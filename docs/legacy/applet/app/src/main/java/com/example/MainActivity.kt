package com.example

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import com.example.ui.screens.*
import com.example.ui.theme.MyApplicationTheme
import com.example.viewmodel.MainViewModel

enum class MainTab(val title: String, val icon: ImageVector) {
    HOME("Home", Icons.Default.Home),
    PRODUCTS("Inventory", Icons.Default.Inventory2),
    POS("POS Sale", Icons.Default.PointOfSale),
    BATTERIES("Batteries", Icons.Default.BatteryChargingFull),
    MORE("More", Icons.Default.Menu)
}

enum class SubScreen {
    NONE,
    ADD_EDIT_PRODUCT,
    CUSTOMERS,
    EXPENSES,
    REPORTS,
    SETTINGS
}

class MainActivity : ComponentActivity() {

    private val viewModel: MainViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            MyApplicationTheme {
                MainAppContent(viewModel = viewModel)
            }
        }
    }
}

@Composable
fun MainAppContent(viewModel: MainViewModel) {
    var currentTab by remember { mutableStateOf(MainTab.HOME) }
    var subScreen by remember { mutableStateOf(SubScreen.NONE) }
    var editingProductId by remember { mutableStateOf<Long?>(null) }
    var initialBarcodeForAdd by remember { mutableStateOf("") }

    // Handle back button when inside a sub-screen
    BackHandler(enabled = subScreen != SubScreen.NONE) {
        subScreen = SubScreen.NONE
        editingProductId = null
        initialBarcodeForAdd = ""
    }

    Scaffold(
        bottomBar = {
            if (subScreen == SubScreen.NONE) {
                NavigationBar {
                    MainTab.entries.forEach { tab ->
                        NavigationBarItem(
                            selected = currentTab == tab,
                            onClick = { currentTab = tab },
                            icon = { Icon(tab.icon, contentDescription = tab.title) },
                            label = { Text(tab.title) },
                            modifier = Modifier.testTag("nav_tab_${tab.name.lowercase()}")
                        )
                    }
                }
            }
        }
    ) { innerPadding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
        ) {
            when (subScreen) {
                SubScreen.ADD_EDIT_PRODUCT -> {
                    AddEditProductScreen(
                        viewModel = viewModel,
                        productId = editingProductId,
                        initialBarcode = initialBarcodeForAdd,
                        onNavigateBack = {
                            subScreen = SubScreen.NONE
                            editingProductId = null
                            initialBarcodeForAdd = ""
                        }
                    )
                }
                SubScreen.CUSTOMERS -> {
                    CustomersScreen(viewModel = viewModel)
                }
                SubScreen.EXPENSES -> {
                    ExpensesScreen(viewModel = viewModel)
                }
                SubScreen.REPORTS -> {
                    ReportsScreen(viewModel = viewModel)
                }
                SubScreen.SETTINGS -> {
                    SettingsScreen(viewModel = viewModel)
                }
                SubScreen.NONE -> {
                    when (currentTab) {
                        MainTab.HOME -> {
                            HomeScreen(
                                viewModel = viewModel,
                                onNavigateToProducts = { currentTab = MainTab.PRODUCTS },
                                onNavigateToAddProductWithBarcode = { barcode ->
                                    initialBarcodeForAdd = barcode
                                    editingProductId = null
                                    subScreen = SubScreen.ADD_EDIT_PRODUCT
                                },
                                onNavigateToPos = { currentTab = MainTab.POS },
                                onNavigateToBatteries = { currentTab = MainTab.BATTERIES },
                                onNavigateToCustomers = { subScreen = SubScreen.CUSTOMERS },
                                onNavigateToExpenses = { subScreen = SubScreen.EXPENSES }
                            )
                        }
                        MainTab.PRODUCTS -> {
                            ProductsScreen(
                                viewModel = viewModel,
                                onNavigateToAddProduct = {
                                    editingProductId = null
                                    initialBarcodeForAdd = ""
                                    subScreen = SubScreen.ADD_EDIT_PRODUCT
                                },
                                onNavigateToEditProduct = { id ->
                                    editingProductId = id
                                    initialBarcodeForAdd = ""
                                    subScreen = SubScreen.ADD_EDIT_PRODUCT
                                }
                            )
                        }
                        MainTab.POS -> {
                            PosScreen(viewModel = viewModel)
                        }
                        MainTab.BATTERIES -> {
                            BatteryManagerScreen(viewModel = viewModel)
                        }
                        MainTab.MORE -> {
                            MoreOptionsScreen(
                                onNavigateToCustomers = { subScreen = SubScreen.CUSTOMERS },
                                onNavigateToExpenses = { subScreen = SubScreen.EXPENSES },
                                onNavigateToReports = { subScreen = SubScreen.REPORTS },
                                onNavigateToSettings = { subScreen = SubScreen.SETTINGS }
                            )
                        }
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MoreOptionsScreen(
    onNavigateToCustomers: () -> Unit,
    onNavigateToExpenses: () -> Unit,
    onNavigateToReports: () -> Unit,
    onNavigateToSettings: () -> Unit
) {
    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Shop Management", style = MaterialTheme.typography.titleLarge) }
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            MoreOptionCard(
                title = "Customer Accounts & Dues",
                subtitle = "Manage customers, dues, and payment collections",
                icon = Icons.Default.People,
                onClick = onNavigateToCustomers
            )

            MoreOptionCard(
                title = "Shop Expenses",
                subtitle = "Track daily shop overheads, rent and utility bills",
                icon = Icons.Default.ReceiptLong,
                onClick = onNavigateToExpenses
            )

            MoreOptionCard(
                title = "Financial Reports",
                subtitle = "Sales revenue, inventory cost, and projected profits",
                icon = Icons.Default.Assessment,
                onClick = onNavigateToReports
            )

            MoreOptionCard(
                title = "Settings & Diagnostics",
                subtitle = "Shop profile, cloud sync status, and ML Kit scanner test",
                icon = Icons.Default.Settings,
                onClick = onNavigateToSettings
            )
        }
    }
}

@Composable
fun MoreOptionCard(
    title: String,
    subtitle: String,
    icon: ImageVector,
    onClick: () -> Unit
) {
    Card(
        onClick = onClick,
        modifier = Modifier.fillMaxWidth(),
        shape = androidx.compose.foundation.shape.RoundedCornerShape(14.dp)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp),
            verticalAlignment = androidx.compose.ui.Alignment.CenterVertically
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = MaterialTheme.colorScheme.primary,
                modifier = Modifier.size(28.dp)
            )
            Spacer(modifier = Modifier.width(16.dp))
            Column(modifier = Modifier.weight(1f)) {
                Text(title, style = MaterialTheme.typography.titleMedium)
                Text(
                    subtitle,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            Icon(
                imageVector = Icons.Default.ChevronRight,
                contentDescription = null,
                tint = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
    }
}
