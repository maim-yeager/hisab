package com.example.viewmodel

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.example.data.local.AppDatabase
import com.example.data.local.entity.*
import com.example.data.repository.ShopRepository
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch

data class PosCartItem(
    val product: ProductEntity,
    val quantity: Int = 1
) {
    val subtotalPaise: Long get() = product.sellingPricePaise * quantity
}

class MainViewModel(application: Application) : AndroidViewModel(application) {

    private val database = AppDatabase.getDatabase(application)
    val repository = ShopRepository(database.shopDao())

    // --- State Flows ---
    val products: StateFlow<List<ProductEntity>> = repository.allProducts
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val categories: StateFlow<List<CategoryEntity>> = repository.allCategories
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val customers: StateFlow<List<CustomerEntity>> = repository.allCustomers
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val sales: StateFlow<List<SaleEntity>> = repository.allSales
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val expenses: StateFlow<List<ExpenseEntity>> = repository.allExpenses
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val batteryUnits: StateFlow<List<BatteryUnitEntity>> = repository.allBatteryUnits
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    // --- Pull to refresh ---
    private val _isRefreshing = MutableStateFlow(false)
    val isRefreshing: StateFlow<Boolean> = _isRefreshing.asStateFlow()

    // --- Barcode Scanner Lookup State ---
    private val _scannedProduct = MutableStateFlow<ProductEntity?>(null)
    val scannedProduct: StateFlow<ProductEntity?> = _scannedProduct.asStateFlow()

    private val _scannedUnrecognizedBarcode = MutableStateFlow<String?>(null)
    val scannedUnrecognizedBarcode: StateFlow<String?> = _scannedUnrecognizedBarcode.asStateFlow()

    private val _scannerNotificationMessage = MutableStateFlow<String?>(null)
    val scannerNotificationMessage: StateFlow<String?> = _scannerNotificationMessage.asStateFlow()

    // --- POS Cart ---
    private val _cartItems = MutableStateFlow<List<PosCartItem>>(emptyList())
    val cartItems: StateFlow<List<PosCartItem>> = _cartItems.asStateFlow()

    val cartTotalPaise: StateFlow<Long> = _cartItems.map { items ->
        items.sumOf { it.subtotalPaise }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), 0L)

    init {
        // Seed default categories if empty
        viewModelScope.launch {
            categories.first().let { current ->
                if (current.isEmpty()) {
                    val defaults = listOf(
                        "Smartphones", "Feature Phones", "Batteries", "Chargers & Cables",
                        "Screen Protectors", "Back Covers", "Earphones & Audio", "Spare Parts"
                    )
                    defaults.forEach { name ->
                        repository.addCategory(CategoryEntity(name = name))
                    }
                }
            }
        }
    }

    // --- Barcode Scanner Handling ---
    fun onBarcodeScanned(barcode: String) {
        viewModelScope.launch {
            val code = barcode.trim()
            val match = repository.getProductByBarcode(code)
            if (match != null) {
                _scannedProduct.value = match
                _scannedUnrecognizedBarcode.value = null
                _scannerNotificationMessage.value = "Found: ${match.name} (${match.brand})"
            } else {
                _scannedProduct.value = null
                _scannedUnrecognizedBarcode.value = code
                _scannerNotificationMessage.value = "No product found with barcode $code"
            }
        }
    }

    fun clearScannedLookup() {
        _scannedProduct.value = null
        _scannedUnrecognizedBarcode.value = null
        _scannerNotificationMessage.value = null
    }

    // --- POS Quick Scan-to-Cart ---
    fun scanAndAddToCart(barcode: String, onResult: (Boolean, String) -> Unit) {
        viewModelScope.launch {
            val match = repository.getProductByBarcode(barcode.trim())
            if (match != null) {
                addToCart(match)
                onResult(true, "Added ${match.name} to cart")
            } else {
                onResult(false, "Barcode $barcode not found in inventory")
            }
        }
    }

    // --- Cart Actions ---
    fun addToCart(product: ProductEntity) {
        val current = _cartItems.value.toMutableList()
        val index = current.indexOfFirst { it.product.id == product.id }
        if (index >= 0) {
            val item = current[index]
            current[index] = item.copy(quantity = item.quantity + 1)
        } else {
            current.add(PosCartItem(product = product, quantity = 1))
        }
        _cartItems.value = current
    }

    fun updateCartQuantity(productId: Long, delta: Int) {
        val current = _cartItems.value.toMutableList()
        val index = current.indexOfFirst { it.product.id == productId }
        if (index >= 0) {
            val item = current[index]
            val newQty = item.quantity + delta
            if (newQty <= 0) {
                current.removeAt(index)
            } else {
                current[index] = item.copy(quantity = newQty)
            }
            _cartItems.value = current
        }
    }

    fun removeFromCart(productId: Long) {
        _cartItems.value = _cartItems.value.filterNot { it.product.id == productId }
    }

    fun clearCart() {
        _cartItems.value = emptyList()
    }

    fun checkoutSale(
        customerName: String,
        customerPhone: String,
        discountPaise: Long,
        paymentMethod: String,
        onComplete: (Long) -> Unit
    ) {
        val items = _cartItems.value
        if (items.isEmpty()) return

        viewModelScope.launch {
            val total = items.sumOf { it.subtotalPaise }
            val finalAmount = (total - discountPaise).coerceAtLeast(0L)
            val invoiceNo = "INV-${System.currentTimeMillis().toString().takeLast(6)}"

            val sale = SaleEntity(
                invoiceNumber = invoiceNo,
                customerName = customerName.ifBlank { "Walk-in Customer" },
                customerPhone = customerPhone,
                totalAmountPaise = total,
                discountPaise = discountPaise,
                paidAmountPaise = finalAmount,
                paymentMethod = paymentMethod
            )

            val saleItems = items.map {
                SaleItemEntity(
                    saleId = 0,
                    productId = it.product.id,
                    productName = it.product.name,
                    barcode = it.product.barcode,
                    quantity = it.quantity,
                    unitPricePaise = it.product.sellingPricePaise,
                    subtotalPaise = it.subtotalPaise
                )
            }

            val saleId = repository.completeSale(sale, saleItems)
            clearCart()
            onComplete(saleId)
        }
    }

    // --- Product Management ---
    fun saveProduct(
        id: Long = 0,
        name: String,
        brand: String,
        model: String,
        category: String,
        section: String,
        costPricePaise: Long,
        sellingPricePaise: Long,
        stockQuantity: Int,
        minStockAlert: Int,
        barcode: String,
        productCode: String,
        ram: String = "",
        storage: String = "",
        color: String = "",
        warrantyMonths: Int = 12,
        onDone: () -> Unit
    ) {
        viewModelScope.launch {
            val product = ProductEntity(
                id = id,
                name = name.trim(),
                brand = brand.trim(),
                model = model.trim(),
                category = category.trim(),
                section = section.trim().ifBlank { "General" },
                costPricePaise = costPricePaise,
                sellingPricePaise = sellingPricePaise,
                stockQuantity = stockQuantity,
                minStockAlert = minStockAlert,
                barcode = barcode.trim(),
                productCode = productCode.trim().ifBlank {
                    if (barcode.isNotBlank()) barcode.trim() else "PRD-${System.currentTimeMillis().toString().takeLast(6)}"
                },
                ram = ram.trim(),
                storage = storage.trim(),
                color = color.trim(),
                warrantyMonths = warrantyMonths
            )

            if (id == 0L) {
                repository.addProduct(product)
            } else {
                repository.updateProduct(product)
            }
            onDone()
        }
    }

    fun adjustStock(productId: Long, delta: Int) {
        viewModelScope.launch {
            repository.adjustStock(productId, delta)
        }
    }

    fun deleteProduct(product: ProductEntity) {
        viewModelScope.launch {
            repository.deleteProduct(product)
        }
    }

    // --- Battery Management ---
    fun addBatteryUnit(
        brand: String,
        model: String,
        mah: Int,
        costPaise: Long,
        sellingPaise: Long,
        barcode: String,
        warrantyMonths: Int,
        onDone: () -> Unit
    ) {
        viewModelScope.launch {
            val unit = BatteryUnitEntity(
                brand = brand.trim(),
                model = model.trim(),
                mah = mah,
                purchasePricePaise = costPaise,
                sellingPricePaise = sellingPaise,
                barcodeOrSerial = barcode.trim(),
                warrantyMonths = warrantyMonths
            )
            repository.addBatteryUnit(unit)
            onDone()
        }
    }

    // --- Customer Management ---
    fun addCustomer(name: String, phone: String, address: String, initialDuePaise: Long, onDone: () -> Unit) {
        viewModelScope.launch {
            val customer = CustomerEntity(
                name = name.trim(),
                phone = phone.trim(),
                address = address.trim(),
                totalDuePaise = initialDuePaise
            )
            repository.addCustomer(customer)
            onDone()
        }
    }

    fun recordCustomerPayment(customerId: Long, amountPaise: Long) {
        viewModelScope.launch {
            repository.recordCustomerPayment(customerId, amountPaise)
        }
    }

    // --- Expense Management ---
    fun addExpense(category: String, amountPaise: Long, note: String, onDone: () -> Unit) {
        viewModelScope.launch {
            val expense = ExpenseEntity(
                category = category.trim(),
                amountPaise = amountPaise,
                note = note.trim()
            )
            repository.addExpense(expense)
            onDone()
        }
    }

    fun refreshAllData() {
        viewModelScope.launch {
            _isRefreshing.value = true
            try {
                // Simulate network sync check
                kotlinx.coroutines.delay(800)
            } finally {
                _isRefreshing.value = false
            }
        }
    }
}
