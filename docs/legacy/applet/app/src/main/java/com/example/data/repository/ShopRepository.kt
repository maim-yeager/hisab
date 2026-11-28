package com.example.data.repository

import com.example.data.firebase.FirebaseSyncRepository
import com.example.data.local.dao.ShopDao
import com.example.data.local.entity.*
import kotlinx.coroutines.flow.Flow

class ShopRepository(
    val shopDao: ShopDao,
    val firebaseSyncRepository: FirebaseSyncRepository = FirebaseSyncRepository()
) {
    val allProducts: Flow<List<ProductEntity>> = shopDao.getAllProducts()
    val allCategories: Flow<List<CategoryEntity>> = shopDao.getAllCategories()
    val allCustomers: Flow<List<CustomerEntity>> = shopDao.getAllCustomers()
    val allSales: Flow<List<SaleEntity>> = shopDao.getAllSales()
    val allExpenses: Flow<List<ExpenseEntity>> = shopDao.getAllExpenses()
    val allBatteryUnits: Flow<List<BatteryUnitEntity>> = shopDao.getAllBatteryUnits()

    suspend fun getProductByBarcode(barcode: String): ProductEntity? {
        return shopDao.getProductByBarcodeOrCode(barcode.trim())
    }

    suspend fun addProduct(product: ProductEntity): Long {
        val id = shopDao.insertProduct(product)
        val inserted = product.copy(id = id)
        firebaseSyncRepository.syncProductToCloud(inserted)
        return id
    }

    suspend fun updateProduct(product: ProductEntity) {
        val updated = product.copy(updatedAt = System.currentTimeMillis())
        shopDao.updateProduct(updated)
        firebaseSyncRepository.syncProductToCloud(updated)
    }

    suspend fun deleteProduct(product: ProductEntity) {
        shopDao.archiveProduct(product.id)
    }

    suspend fun adjustStock(productId: Long, delta: Int) {
        shopDao.adjustProductStock(productId, delta)
        val product = shopDao.getProductById(productId)
        if (product != null) {
            firebaseSyncRepository.syncProductToCloud(product)
        }
    }

    suspend fun addCustomer(customer: CustomerEntity): Long {
        val id = shopDao.insertCustomer(customer)
        val inserted = customer.copy(id = id)
        firebaseSyncRepository.syncCustomerToCloud(inserted)
        return id
    }

    suspend fun recordCustomerPayment(customerId: Long, amountPaise: Long) {
        shopDao.recordCustomerPayment(customerId, amountPaise)
    }

    suspend fun completeSale(
        sale: SaleEntity,
        items: List<SaleItemEntity>
    ): Long {
        val saleId = shopDao.insertSale(sale)
        val mappedItems = items.map { it.copy(saleId = saleId) }
        shopDao.insertSaleItems(mappedItems)

        // Deduct stock for each item sold
        for (item in items) {
            shopDao.adjustProductStock(item.productId, -item.quantity)
        }
        return saleId
    }

    suspend fun addExpense(expense: ExpenseEntity): Long {
        val id = shopDao.insertExpense(expense)
        val inserted = expense.copy(id = id)
        firebaseSyncRepository.syncExpenseToCloud(inserted)
        return id
    }

    suspend fun addBatteryUnit(battery: BatteryUnitEntity): Long {
        return shopDao.insertBatteryUnit(battery)
    }

    suspend fun addCategory(category: CategoryEntity): Long {
        return shopDao.insertCategory(category)
    }
}
