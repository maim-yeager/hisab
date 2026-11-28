package com.example.ui.screens

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Assessment
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.ui.theme.ErrorRed
import com.example.ui.theme.PrimaryBlue
import com.example.ui.theme.SuccessGreen
import com.example.util.MoneyUtils
import com.example.viewmodel.MainViewModel

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ReportsScreen(
    viewModel: MainViewModel
) {
    val products by viewModel.products.collectAsState()
    val sales by viewModel.sales.collectAsState()
    val expenses by viewModel.expenses.collectAsState()
    val customers by viewModel.customers.collectAsState()

    val totalRevenuePaise = remember(sales) { sales.sumOf { it.paidAmountPaise } }
    val totalExpensePaise = remember(expenses) { expenses.sumOf { it.amountPaise } }
    val totalStockCostPaise = remember(products) { products.sumOf { it.costPricePaise * it.stockQuantity } }
    val totalStockSellingPaise = remember(products) { products.sumOf { it.sellingPricePaise * it.stockQuantity } }
    val potentialStockProfitPaise = (totalStockSellingPaise - totalStockCostPaise).coerceAtLeast(0L)
    val totalCustomerDuesPaise = remember(customers) { customers.sumOf { it.totalDuePaise } }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Business Financial Report", fontWeight = FontWeight.Bold) }
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.5f))
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text("Total Sales Revenue", style = MaterialTheme.typography.labelLarge)
                    Text(
                        MoneyUtils.formatBDT(totalRevenuePaise),
                        style = MaterialTheme.typography.headlineMedium,
                        fontWeight = FontWeight.Bold,
                        color = SuccessGreen
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    Text("From ${sales.size} completed invoices", style = MaterialTheme.typography.bodySmall)
                }
            }

            Text("Profit & Expense Analysis", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)

            ReportRowCard(title = "Total Shop Expenses", value = MoneyUtils.formatBDT(totalExpensePaise), color = ErrorRed)
            ReportRowCard(title = "Estimated Inventory Cost", value = MoneyUtils.formatBDT(totalStockCostPaise), color = PrimaryBlue)
            ReportRowCard(title = "Projected Inventory Retail Value", value = MoneyUtils.formatBDT(totalStockSellingPaise), color = PrimaryBlue)
            ReportRowCard(title = "Projected Retail Margin", value = MoneyUtils.formatBDT(potentialStockProfitPaise), color = SuccessGreen)
            ReportRowCard(title = "Outstanding Customer Dues", value = MoneyUtils.formatBDT(totalCustomerDuesPaise), color = ErrorRed)
        }
    }
}

@Composable
fun ReportRowCard(
    title: String,
    value: String,
    color: androidx.compose.ui.graphics.Color
) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(12.dp)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp),
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Text(title, fontWeight = FontWeight.Medium)
            Text(value, fontWeight = FontWeight.Bold, color = color)
        }
    }
}
