package com.example.ui.screens

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.QrCodeScanner
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.example.data.local.entity.ProductEntity
import com.example.util.BarcodeScannerDialog
import com.example.util.MoneyUtils
import com.example.viewmodel.MainViewModel

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AddEditProductScreen(
    viewModel: MainViewModel,
    productId: Long? = null,
    initialBarcode: String = "",
    onNavigateBack: () -> Unit
) {
    val products by viewModel.products.collectAsState()
    val categories by viewModel.categories.collectAsState()

    val existingProduct = remember(productId, products) {
        if (productId != null && productId != 0L) {
            products.find { it.id == productId }
        } else null
    }

    var name by remember { mutableStateOf(existingProduct?.name ?: "") }
    var brand by remember { mutableStateOf(existingProduct?.brand ?: "") }
    var model by remember { mutableStateOf(existingProduct?.model ?: "") }
    var selectedCategory by remember { mutableStateOf(existingProduct?.category ?: "Smartphones") }
    var section by remember { mutableStateOf(existingProduct?.section ?: "General") }
    var costPriceTaka by remember {
        mutableStateOf(if (existingProduct != null) MoneyUtils.toTakaString(existingProduct.costPricePaise) else "")
    }
    var sellingPriceTaka by remember {
        mutableStateOf(if (existingProduct != null) MoneyUtils.toTakaString(existingProduct.sellingPricePaise) else "")
    }
    var stockQuantityStr by remember {
        mutableStateOf(if (existingProduct != null) existingProduct.stockQuantity.toString() else "1")
    }
    var minStockAlertStr by remember {
        mutableStateOf(if (existingProduct != null) existingProduct.minStockAlert.toString() else "2")
    }
    var barcode by remember {
        mutableStateOf(existingProduct?.barcode ?: initialBarcode)
    }
    var ram by remember { mutableStateOf(existingProduct?.ram ?: "") }
    var storage by remember { mutableStateOf(existingProduct?.storage ?: "") }
    var color by remember { mutableStateOf(existingProduct?.color ?: "") }
    var warrantyMonthsStr by remember {
        mutableStateOf(if (existingProduct != null) existingProduct.warrantyMonths.toString() else "12")
    }

    var showScannerDialog by remember { mutableStateOf(false) }
    var categoryDropdownExpanded by remember { mutableStateOf(false) }

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Text(
                        if (existingProduct != null) "Edit Product" else "Add New Product",
                        fontWeight = FontWeight.Bold
                    )
                },
                navigationIcon = {
                    IconButton(onClick = onNavigateBack) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back")
                    }
                },
                actions = {
                    if (existingProduct != null) {
                        IconButton(
                            onClick = {
                                viewModel.deleteProduct(existingProduct)
                                onNavigateBack()
                            },
                            modifier = Modifier.testTag("delete_product_button")
                        ) {
                            Icon(Icons.Default.Delete, contentDescription = "Delete product", tint = MaterialTheme.colorScheme.error)
                        }
                    }
                }
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            // Barcode Section with ML Kit Scan Button
            Card(
                colors = CardDefaults.cardColors(
                    containerColor = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.5f)
                ),
                shape = RoundedCornerShape(12.dp)
            ) {
                Column(modifier = Modifier.padding(12.dp)) {
                    Text(
                        text = "Product Barcode / QR Label",
                        style = MaterialTheme.typography.labelLarge,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.primary
                    )
                    Spacer(modifier = Modifier.height(8.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        OutlinedTextField(
                            value = barcode,
                            onValueChange = { barcode = it },
                            modifier = Modifier
                                .weight(1f)
                                .testTag("product_barcode_input"),
                            label = { Text("Barcode / Label Code") },
                            placeholder = { Text("e.g. 8901234567890") },
                            singleLine = true
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Button(
                            onClick = { showScannerDialog = true },
                            modifier = Modifier.testTag("scan_product_barcode_button"),
                            contentPadding = PaddingValues(horizontal = 14.dp, vertical = 14.dp)
                        ) {
                            Icon(Icons.Default.QrCodeScanner, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("Scan")
                        }
                    }
                }
            }

            // Basic Info
            OutlinedTextField(
                value = name,
                onValueChange = { name = it },
                label = { Text("Product Name *") },
                placeholder = { Text("e.g. Samsung Galaxy A15 5G") },
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("product_name_input"),
                singleLine = true
            )

            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedTextField(
                    value = brand,
                    onValueChange = { brand = it },
                    label = { Text("Brand") },
                    placeholder = { Text("e.g. Samsung") },
                    modifier = Modifier
                        .weight(1f)
                        .testTag("product_brand_input"),
                    singleLine = true
                )
                OutlinedTextField(
                    value = model,
                    onValueChange = { model = it },
                    label = { Text("Model") },
                    placeholder = { Text("e.g. SM-A156B") },
                    modifier = Modifier
                        .weight(1f)
                        .testTag("product_model_input"),
                    singleLine = true
                )
            }

            // Category Dropdown
            ExposedDropdownMenuBox(
                expanded = categoryDropdownExpanded,
                onExpandedChange = { categoryDropdownExpanded = !categoryDropdownExpanded }
            ) {
                OutlinedTextField(
                    value = selectedCategory,
                    onValueChange = {},
                    readOnly = true,
                    label = { Text("Category") },
                    trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = categoryDropdownExpanded) },
                    modifier = Modifier
                        .fillMaxWidth()
                        .menuAnchor()
                        .testTag("product_category_dropdown")
                )
                ExposedDropdownMenu(
                    expanded = categoryDropdownExpanded,
                    onDismissRequest = { categoryDropdownExpanded = false }
                ) {
                    val catList = if (categories.isNotEmpty()) categories.map { it.name } else listOf("Smartphones", "Batteries", "Accessories")
                    catList.forEach { cat ->
                        DropdownMenuItem(
                            text = { Text(cat) },
                            onClick = {
                                selectedCategory = cat
                                categoryDropdownExpanded = false
                            }
                        )
                    }
                }
            }

            // Pricing
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedTextField(
                    value = costPriceTaka,
                    onValueChange = { costPriceTaka = it },
                    label = { Text("Cost Price (৳) *") },
                    placeholder = { Text("e.g. 15000") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                    modifier = Modifier
                        .weight(1f)
                        .testTag("product_cost_price_input"),
                    singleLine = true
                )
                OutlinedTextField(
                    value = sellingPriceTaka,
                    onValueChange = { sellingPriceTaka = it },
                    label = { Text("Selling Price (৳) *") },
                    placeholder = { Text("e.g. 17500") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                    modifier = Modifier
                        .weight(1f)
                        .testTag("product_selling_price_input"),
                    singleLine = true
                )
            }

            // Stock & Low Stock Alert
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedTextField(
                    value = stockQuantityStr,
                    onValueChange = { stockQuantityStr = it },
                    label = { Text("Stock Quantity *") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                    modifier = Modifier
                        .weight(1f)
                        .testTag("product_stock_input"),
                    singleLine = true
                )
                OutlinedTextField(
                    value = minStockAlertStr,
                    onValueChange = { minStockAlertStr = it },
                    label = { Text("Min Stock Alert") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                    modifier = Modifier
                        .weight(1f)
                        .testTag("product_min_stock_input"),
                    singleLine = true
                )
            }

            // Specs
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedTextField(
                    value = ram,
                    onValueChange = { ram = it },
                    label = { Text("RAM (e.g. 6GB)") },
                    modifier = Modifier.weight(1f),
                    singleLine = true
                )
                OutlinedTextField(
                    value = storage,
                    onValueChange = { storage = it },
                    label = { Text("Storage (e.g. 128GB)") },
                    modifier = Modifier.weight(1f),
                    singleLine = true
                )
            }

            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedTextField(
                    value = color,
                    onValueChange = { color = it },
                    label = { Text("Color") },
                    modifier = Modifier.weight(1f),
                    singleLine = true
                )
                OutlinedTextField(
                    value = warrantyMonthsStr,
                    onValueChange = { warrantyMonthsStr = it },
                    label = { Text("Warranty (Months)") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                    modifier = Modifier.weight(1f),
                    singleLine = true
                )
            }

            Spacer(modifier = Modifier.height(16.dp))

            Button(
                onClick = {
                    if (name.isNotBlank()) {
                        val costPaise = MoneyUtils.toPaise(costPriceTaka)
                        val sellPaise = MoneyUtils.toPaise(sellingPriceTaka)
                        val stock = stockQuantityStr.toIntOrNull() ?: 1
                        val minStock = minStockAlertStr.toIntOrNull() ?: 2
                        val warranty = warrantyMonthsStr.toIntOrNull() ?: 12

                        viewModel.saveProduct(
                            id = existingProduct?.id ?: 0L,
                            name = name,
                            brand = brand,
                            model = model,
                            category = selectedCategory,
                            section = section,
                            costPricePaise = costPaise,
                            sellingPricePaise = sellPaise,
                            stockQuantity = stock,
                            minStockAlert = minStock,
                            barcode = barcode,
                            productCode = if (barcode.isNotBlank()) barcode else "",
                            ram = ram,
                            storage = storage,
                            color = color,
                            warrantyMonths = warranty,
                            onDone = onNavigateBack
                        )
                    }
                },
                enabled = name.isNotBlank() && sellingPriceTaka.isNotBlank(),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(52.dp)
                    .testTag("save_product_submit_button"),
                shape = RoundedCornerShape(12.dp)
            ) {
                Text(
                    text = if (existingProduct != null) "Update Product" else "Save Product to Inventory",
                    fontWeight = FontWeight.Bold,
                    fontSize = 16.sp
                )
            }
        }
    }

    if (showScannerDialog) {
        BarcodeScannerDialog(
            title = "Scan Product Label",
            subtitle = "Align product box barcode to auto-populate",
            onBarcodeDetected = { scannedCode ->
                barcode = scannedCode
            },
            onDismiss = { showScannerDialog = false }
        )
    }
}
