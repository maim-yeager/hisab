package com.example.ui.screens

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.example.data.local.entity.BatteryUnitEntity
import com.example.ui.theme.PrimaryBlue
import com.example.ui.theme.SuccessGreen
import com.example.util.BarcodeScannerDialog
import com.example.util.MoneyUtils
import com.example.viewmodel.MainViewModel

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun BatteryManagerScreen(
    viewModel: MainViewModel
) {
    val batteries by viewModel.batteryUnits.collectAsState()

    var showAddDialog by remember { mutableStateOf(false) }
    var showScannerDialog by remember { mutableStateOf(false) }

    var brand by remember { mutableStateOf("") }
    var model by remember { mutableStateOf("") }
    var mahStr by remember { mutableStateOf("4000") }
    var costTaka by remember { mutableStateOf("") }
    var sellingTaka by remember { mutableStateOf("") }
    var barcode by remember { mutableStateOf("") }
    var warrantyMonthsStr by remember { mutableStateOf("6") }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Battery Inventory (${batteries.size})", fontWeight = FontWeight.Bold) },
                actions = {
                    FilledTonalButton(
                        onClick = { showAddDialog = true },
                        modifier = Modifier.padding(end = 8.dp)
                    ) {
                        Icon(Icons.Default.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.width(4.dp))
                        Text("Add Battery")
                    }
                }
            )
        },
        floatingActionButton = {
            ExtendedFloatingActionButton(
                onClick = { showAddDialog = true },
                icon = { Icon(Icons.Default.Add, contentDescription = null) },
                text = { Text("Add Battery Unit") },
                modifier = Modifier.testTag("add_battery_fab")
            )
        }
    ) { padding ->
        if (batteries.isEmpty()) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(padding)
                    .padding(32.dp),
                contentAlignment = Alignment.Center
            ) {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Icon(
                        imageVector = Icons.Default.BatteryChargingFull,
                        contentDescription = null,
                        modifier = Modifier.size(64.dp),
                        tint = MaterialTheme.colorScheme.primary
                    )
                    Spacer(modifier = Modifier.height(12.dp))
                    Text("No batteries in stock", style = MaterialTheme.typography.titleMedium)
                    Spacer(modifier = Modifier.height(6.dp))
                    Text(
                        "Track smartphone batteries, mAh capacity, warranty and barcodes",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Spacer(modifier = Modifier.height(16.dp))
                    Button(onClick = { showAddDialog = true }) {
                        Text("Add First Battery")
                    }
                }
            }
        } else {
            LazyColumn(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(padding)
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                items(batteries, key = { it.id }) { b ->
                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Column(modifier = Modifier.padding(12.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = "${b.brand} ${b.model}",
                                    fontWeight = FontWeight.Bold,
                                    style = MaterialTheme.typography.titleMedium
                                )
                                Badge(containerColor = SuccessGreen) {
                                    Text("${b.mah} mAh", modifier = Modifier.padding(4.dp))
                                }
                            }
                            Spacer(modifier = Modifier.height(4.dp))
                            Text(
                                text = "Sale: ${MoneyUtils.formatBDT(b.sellingPricePaise)} | Cost: ${MoneyUtils.formatBDT(b.purchasePricePaise)}",
                                style = MaterialTheme.typography.bodyMedium,
                                color = PrimaryBlue
                            )
                            if (b.barcodeOrSerial.isNotBlank()) {
                                Text(
                                    text = "Serial/Barcode: ${b.barcodeOrSerial}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                            Text(
                                text = "Warranty: ${b.warrantyMonths} Months | Status: ${b.status}",
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                }
            }
        }
    }

    // Add Battery Dialog
    if (showAddDialog) {
        AlertDialog(
            onDismissRequest = { showAddDialog = false },
            title = { Text("Add Battery Unit") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(
                            value = brand,
                            onValueChange = { brand = it },
                            label = { Text("Brand *") },
                            placeholder = { Text("Samsung, iPhone, etc.") },
                            modifier = Modifier.weight(1f),
                            singleLine = true
                        )
                        OutlinedTextField(
                            value = model,
                            onValueChange = { model = it },
                            label = { Text("Model *") },
                            placeholder = { Text("A15, 11 Pro, etc.") },
                            modifier = Modifier.weight(1f),
                            singleLine = true
                        )
                    }

                    OutlinedTextField(
                        value = mahStr,
                        onValueChange = { mahStr = it },
                        label = { Text("Capacity (mAh) *") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true
                    )

                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(
                            value = costTaka,
                            onValueChange = { costTaka = it },
                            label = { Text("Cost (৳) *") },
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                            modifier = Modifier.weight(1f),
                            singleLine = true
                        )
                        OutlinedTextField(
                            value = sellingTaka,
                            onValueChange = { sellingTaka = it },
                            label = { Text("Selling (৳) *") },
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                            modifier = Modifier.weight(1f),
                            singleLine = true
                        )
                    }

                    // Barcode field with Scan button
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        OutlinedTextField(
                            value = barcode,
                            onValueChange = { barcode = it },
                            label = { Text("Barcode / Serial") },
                            modifier = Modifier.weight(1f),
                            singleLine = true
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        IconButton(onClick = { showScannerDialog = true }) {
                            Icon(Icons.Default.QrCodeScanner, contentDescription = "Scan barcode", tint = MaterialTheme.colorScheme.primary)
                        }
                    }

                    OutlinedTextField(
                        value = warrantyMonthsStr,
                        onValueChange = { warrantyMonthsStr = it },
                        label = { Text("Warranty (Months)") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        if (brand.isNotBlank() && model.isNotBlank() && sellingTaka.isNotBlank()) {
                            viewModel.addBatteryUnit(
                                brand = brand,
                                model = model,
                                mah = mahStr.toIntOrNull() ?: 4000,
                                costPaise = MoneyUtils.toPaise(costTaka),
                                sellingPaise = MoneyUtils.toPaise(sellingTaka),
                                barcode = barcode,
                                warrantyMonths = warrantyMonthsStr.toIntOrNull() ?: 6,
                                onDone = {
                                    showAddDialog = false
                                    brand = ""
                                    model = ""
                                    costTaka = ""
                                    sellingTaka = ""
                                    barcode = ""
                                }
                            )
                        }
                    },
                    enabled = brand.isNotBlank() && model.isNotBlank() && sellingTaka.isNotBlank()
                ) {
                    Text("Save Battery")
                }
            },
            dismissButton = {
                TextButton(onClick = { showAddDialog = false }) {
                    Text("Cancel")
                }
            }
        )
    }

    if (showScannerDialog) {
        BarcodeScannerDialog(
            title = "Scan Battery Barcode",
            subtitle = "Point camera at battery serial or packaging barcode",
            onBarcodeDetected = { scannedCode ->
                barcode = scannedCode
            },
            onDismiss = { showScannerDialog = false }
        )
    }
}
