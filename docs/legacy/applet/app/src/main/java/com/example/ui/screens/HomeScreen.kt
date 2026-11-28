package com.example.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.local.entity.ProductEntity
import com.example.ui.theme.ErrorRed
import com.example.ui.theme.PrimaryBlue
import com.example.ui.theme.SuccessGreen
import com.example.util.BarcodeScannerDialog
import com.example.util.MoneyUtils
import com.example.viewmodel.MainViewModel

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HomeScreen(
    viewModel: MainViewModel,
    onNavigateToProducts: () -> Unit,
    onNavigateToAddProductWithBarcode: (String) -> Unit,
    onNavigateToPos: () -> Unit,
    onNavigateToBatteries: () -> Unit,
    onNavigateToCustomers: () -> Unit,
    onNavigateToExpenses: () -> Unit
) {
    val products by viewModel.products.collectAsState()
    val sales by viewModel.sales.collectAsState()
    val customers by viewModel.customers.collectAsState()
    val isRefreshing by viewModel.isRefreshing.collectAsState()

    var showScannerDialog by remember { mutableStateOf(false) }

    // Scanned product lookup state
    val scannedProduct by viewModel.scannedProduct.collectAsState()
    val scannedBarcodeNotFound by viewModel.scannedUnrecognizedBarcode.collectAsState()
    val scannerNotification by viewModel.scannerNotificationMessage.collectAsState()

    val lowStockItems = remember(products) {
        products.filter { it.stockQuantity <= it.minStockAlert }
    }
    val totalStockCount = remember(products) { products.sumOf { it.stockQuantity } }
    val totalStockValuePaise = remember(products) { products.sumOf { it.costPricePaise * it.stockQuantity } }
    val todaySalesPaise = remember(sales) {
        val startOfDay = System.currentTimeMillis() - 24 * 3600 * 1000
        sales.filter { it.date >= startOfDay }.sumOf { it.paidAmountPaise }
    }
    val totalCustomerDuesPaise = remember(customers) { customers.sumOf { it.totalDuePaise } }

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            imageVector = Icons.Default.PhoneAndroid,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.size(28.dp)
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("Mobile Shop", fontWeight = FontWeight.Bold)
                    }
                },
                actions = {
                    // Quick Barcode Scanner button
                    FilledTonalButton(
                        onClick = { showScannerDialog = true },
                        modifier = Modifier
                            .padding(end = 8.dp)
                            .testTag("home_scan_barcode_button"),
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.QrCodeScanner,
                            contentDescription = "Scan barcode",
                            modifier = Modifier.size(18.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Scan Label", fontWeight = FontWeight.SemiBold)
                    }

                    IconButton(
                        onClick = { viewModel.refreshAllData() },
                        modifier = Modifier.testTag("home_refresh_button")
                    ) {
                        Icon(
                            imageVector = Icons.Default.Refresh,
                            contentDescription = "Refresh data"
                        )
                    }
                }
            )
        }
    ) { padding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(horizontal = 16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            // Notification or Quick Scan Banner
            item {
                Card(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { showScannerDialog = true }
                        .testTag("home_scanner_hero_card"),
                    colors = CardDefaults.cardColors(
                        containerColor = MaterialTheme.colorScheme.primaryContainer
                    ),
                    shape = RoundedCornerShape(16.dp)
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(16.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Box(
                            modifier = Modifier
                                .size(48.dp)
                                .background(MaterialTheme.colorScheme.primary, CircleShape),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = Icons.Default.QrCodeScanner,
                                contentDescription = null,
                                tint = Color.White,
                                modifier = Modifier.size(26.dp)
                            )
                        }
                        Spacer(modifier = Modifier.width(14.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "Scan Barcode / Label",
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.Bold,
                                color = MaterialTheme.colorScheme.onPrimaryContainer
                            )
                            Text(
                                text = "Instant ML Kit scanner to look up inventory or add product",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onPrimaryContainer.copy(alpha = 0.8f)
                            )
                        }
                        Icon(
                            imageVector = Icons.Default.ChevronRight,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.onPrimaryContainer
                        )
                    }
                }
            }

            // Quick Stats Grid
            item {
                Text(
                    text = "Shop Overview",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold
                )
                Spacer(modifier = Modifier.height(8.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    StatCard(
                        title = "Today Sales",
                        value = MoneyUtils.formatBDT(todaySalesPaise),
                        subtitle = "${sales.size} total bills",
                        icon = Icons.Default.PointOfSale,
                        iconColor = SuccessGreen,
                        modifier = Modifier.weight(1f)
                    )
                    StatCard(
                        title = "Stock Count",
                        value = "$totalStockCount units",
                        subtitle = "${products.size} models",
                        icon = Icons.Default.Inventory2,
                        iconColor = PrimaryBlue,
                        modifier = Modifier.weight(1f)
                    )
                }

                Spacer(modifier = Modifier.height(12.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    StatCard(
                        title = "Inventory Value",
                        value = MoneyUtils.formatBDT(totalStockValuePaise),
                        subtitle = "Cost valuation",
                        icon = Icons.Default.AccountBalanceWallet,
                        iconColor = Color(0xFF6A1B9A),
                        modifier = Modifier.weight(1f)
                    )
                    StatCard(
                        title = "Customer Dues",
                        value = MoneyUtils.formatBDT(totalCustomerDuesPaise),
                        subtitle = "${customers.count { it.totalDuePaise > 0 }} pending",
                        icon = Icons.Default.People,
                        iconColor = ErrorRed,
                        modifier = Modifier.weight(1f)
                    )
                }
            }

            // Quick Action Shortcuts
            item {
                Text(
                    text = "Quick Actions",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold
                )
                Spacer(modifier = Modifier.height(8.dp))
                LazyRow(
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    item {
                        ActionChip(
                            label = "POS Register",
                            icon = Icons.Default.ShoppingCartCheckout,
                            onClick = onNavigateToPos,
                            testTag = "home_pos_shortcut"
                        )
                    }
                    item {
                        ActionChip(
                            label = "All Products",
                            icon = Icons.Default.PhoneIphone,
                            onClick = onNavigateToProducts,
                            testTag = "home_products_shortcut"
                        )
                    }
                    item {
                        ActionChip(
                            label = "Batteries",
                            icon = Icons.Default.BatteryChargingFull,
                            onClick = onNavigateToBatteries,
                            testTag = "home_batteries_shortcut"
                        )
                    }
                    item {
                        ActionChip(
                            label = "Customers",
                            icon = Icons.Default.PeopleAlt,
                            onClick = onNavigateToCustomers,
                            testTag = "home_customers_shortcut"
                        )
                    }
                    item {
                        ActionChip(
                            label = "Expenses",
                            icon = Icons.Default.ReceiptLong,
                            onClick = onNavigateToExpenses,
                            testTag = "home_expenses_shortcut"
                        )
                    }
                }
            }

            // Low Stock Warning Section
            if (lowStockItems.isNotEmpty()) {
                item {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(
                                imageVector = Icons.Default.Warning,
                                contentDescription = null,
                                tint = ErrorRed,
                                modifier = Modifier.size(20.dp)
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(
                                text = "Low Stock Alerts (${lowStockItems.size})",
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.Bold,
                                color = ErrorRed
                            )
                        }
                        TextButton(onClick = onNavigateToProducts) {
                            Text("View All")
                        }
                    }

                    Spacer(modifier = Modifier.height(4.dp))

                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        lowStockItems.take(4).forEach { item ->
                            Card(
                                modifier = Modifier.fillMaxWidth(),
                                colors = CardDefaults.cardColors(
                                    containerColor = MaterialTheme.colorScheme.errorContainer.copy(alpha = 0.4f)
                                ),
                                shape = RoundedCornerShape(12.dp)
                            ) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(12.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = item.name,
                                            fontWeight = FontWeight.Bold,
                                            style = MaterialTheme.typography.bodyMedium
                                        )
                                        Text(
                                            text = "${item.brand} • ${item.category}",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant
                                        )
                                    }
                                    Badge(
                                        containerColor = ErrorRed,
                                        contentColor = Color.White
                                    ) {
                                        Text("${item.stockQuantity} left", modifier = Modifier.padding(4.dp))
                                    }
                                }
                            }
                        }
                    }
                }
            }

            // Recent Sales preview
            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "Recent Transactions",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold
                    )
                    TextButton(onClick = onNavigateToPos) {
                        Text("New Sale")
                    }
                }

                if (sales.isEmpty()) {
                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f))
                    ) {
                        Text(
                            text = "No sales recorded yet. Use POS to create sales.",
                            modifier = Modifier.padding(16.dp),
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                } else {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        sales.take(5).forEach { sale ->
                            Card(
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(12.dp)
                            ) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(12.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .size(40.dp)
                                            .background(SuccessGreen.copy(alpha = 0.15f), CircleShape),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Icon(
                                            imageVector = Icons.Default.Receipt,
                                            contentDescription = null,
                                            tint = SuccessGreen,
                                            modifier = Modifier.size(20.dp)
                                        )
                                    }
                                    Spacer(modifier = Modifier.width(12.dp))
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = sale.invoiceNumber,
                                            fontWeight = FontWeight.Bold,
                                            style = MaterialTheme.typography.bodyMedium
                                        )
                                        Text(
                                            text = "${sale.customerName} • ${sale.paymentMethod}",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant
                                        )
                                    }
                                    Text(
                                        text = MoneyUtils.formatBDT(sale.paidAmountPaise),
                                        fontWeight = FontWeight.Bold,
                                        style = MaterialTheme.typography.titleSmall,
                                        color = SuccessGreen
                                    )
                                }
                            }
                        }
                    }
                }
            }

            item { Spacer(modifier = Modifier.height(24.dp)) }
        }
    }

    // ML Kit Barcode Scanner Dialog
    if (showScannerDialog) {
        BarcodeScannerDialog(
            title = "Scan Product Label",
            subtitle = "Point camera at product barcode or box code",
            onBarcodeDetected = { scannedCode ->
                viewModel.onBarcodeScanned(scannedCode)
            },
            onDismiss = { showScannerDialog = false }
        )
    }

    // Modal Sheet or Dialog when a product was scanned!
    if (scannedProduct != null) {
        val product = scannedProduct!!
        AlertDialog(
            onDismissRequest = { viewModel.clearScannedLookup() },
            title = {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(
                        imageVector = Icons.Default.CheckCircle,
                        contentDescription = null,
                        tint = SuccessGreen
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("Product Scanned!")
                }
            },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = product.name,
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold
                    )
                    Text("Brand: ${product.brand} | Model: ${product.model}")
                    Text("Category: ${product.category}")
                    Text(
                        "Selling Price: ${MoneyUtils.formatBDT(product.sellingPricePaise)}",
                        fontWeight = FontWeight.SemiBold,
                        color = PrimaryBlue
                    )
                    Text(
                        "Stock in hand: ${product.stockQuantity} units",
                        fontWeight = FontWeight.SemiBold,
                        color = if (product.stockQuantity <= product.minStockAlert) ErrorRed else SuccessGreen
                    )
                    if (product.barcode.isNotBlank()) {
                        Text("Barcode: ${product.barcode}", style = MaterialTheme.typography.bodySmall)
                    }

                    Spacer(modifier = Modifier.height(4.dp))
                    Text("Quick Stock Adjustment:", fontWeight = FontWeight.SemiBold)
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        OutlinedButton(
                            onClick = { viewModel.adjustStock(product.id, -1) },
                            enabled = product.stockQuantity > 0,
                            modifier = Modifier.testTag("scanned_adjust_minus_one")
                        ) {
                            Text("-1")
                        }
                        OutlinedButton(
                            onClick = { viewModel.adjustStock(product.id, 1) },
                            modifier = Modifier.testTag("scanned_adjust_plus_one")
                        ) {
                            Text("+1")
                        }
                        OutlinedButton(
                            onClick = { viewModel.adjustStock(product.id, 5) },
                            modifier = Modifier.testTag("scanned_adjust_plus_five")
                        ) {
                            Text("+5")
                        }
                    }
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        viewModel.addToCart(product)
                        viewModel.clearScannedLookup()
                        onNavigateToPos()
                    },
                    modifier = Modifier.testTag("scanned_add_to_cart_button")
                ) {
                    Icon(Icons.Default.AddShoppingCart, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(modifier = Modifier.width(6.dp))
                    Text("Add to POS Cart")
                }
            },
            dismissButton = {
                TextButton(
                    onClick = { viewModel.clearScannedLookup() },
                    modifier = Modifier.testTag("scanned_close_button")
                ) {
                    Text("Close")
                }
            }
        )
    }

    // Dialog when barcode was scanned but NOT found in inventory!
    if (scannedBarcodeNotFound != null) {
        val unknownCode = scannedBarcodeNotFound!!
        AlertDialog(
            onDismissRequest = { viewModel.clearScannedLookup() },
            title = {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(
                        imageVector = Icons.Default.Info,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.primary
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("Product Not Found")
                }
            },
            text = {
                Column {
                    Text("No product exists in inventory with barcode:")
                    Spacer(modifier = Modifier.height(6.dp))
                    Surface(
                        color = MaterialTheme.colorScheme.surfaceVariant,
                        shape = RoundedCornerShape(8.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(
                            text = unknownCode,
                            modifier = Modifier.padding(12.dp),
                            fontWeight = FontWeight.Bold,
                            style = MaterialTheme.typography.bodyLarge
                        )
                    }
                    Spacer(modifier = Modifier.height(8.dp))
                    Text("Would you like to register a new product with this barcode label now?")
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        viewModel.clearScannedLookup()
                        onNavigateToAddProductWithBarcode(unknownCode)
                    },
                    modifier = Modifier.testTag("add_scanned_barcode_button")
                ) {
                    Icon(Icons.Default.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(modifier = Modifier.width(6.dp))
                    Text("Add Product")
                }
            },
            dismissButton = {
                TextButton(
                    onClick = { viewModel.clearScannedLookup() },
                    modifier = Modifier.testTag("dismiss_not_found_button")
                ) {
                    Text("Cancel")
                }
            }
        )
    }
}

@Composable
fun StatCard(
    title: String,
    value: String,
    subtitle: String,
    icon: ImageVector,
    iconColor: Color,
    modifier: Modifier = Modifier
) {
    Card(
        modifier = modifier,
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f))
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = title,
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Box(
                    modifier = Modifier
                        .size(32.dp)
                        .background(iconColor.copy(alpha = 0.15f), CircleShape),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(imageVector = icon, contentDescription = null, tint = iconColor, modifier = Modifier.size(18.dp))
                }
            }
            Spacer(modifier = Modifier.height(8.dp))
            Text(
                text = value,
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.Bold
            )
            Spacer(modifier = Modifier.height(2.dp))
            Text(
                text = subtitle,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
    }
}

@Composable
fun ActionChip(
    label: String,
    icon: ImageVector,
    onClick: () -> Unit,
    testTag: String
) {
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(12.dp),
        color = MaterialTheme.colorScheme.surface,
        border = androidx.compose.foundation.BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        modifier = Modifier.testTag(testTag)
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Icon(imageVector = icon, contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(20.dp))
            Spacer(modifier = Modifier.width(8.dp))
            Text(text = label, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodyMedium)
        }
    }
}
