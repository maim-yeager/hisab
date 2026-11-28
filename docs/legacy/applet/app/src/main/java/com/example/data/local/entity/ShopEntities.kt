package com.example.data.local.entity

import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "products")
data class ProductEntity(
    @PrimaryKey(autoGenerate = true)
    val id: Long = 0,
    val name: String,
    val brand: String = "",
    val model: String = "",
    val category: String = "Smartphones",
    val section: String = "General",
    val costPricePaise: Long = 0,
    val sellingPricePaise: Long = 0,
    val stockQuantity: Int = 0,
    val minStockAlert: Int = 2,
    val barcode: String = "",
    val productCode: String = "",
    val ram: String = "",
    val storage: String = "",
    val color: String = "",
    val warrantyMonths: Int = 12,
    val isArchived: Boolean = false,
    val createdAt: Long = System.currentTimeMillis(),
    val updatedAt: Long = System.currentTimeMillis()
)

@Entity(tableName = "categories")
data class CategoryEntity(
    @PrimaryKey(autoGenerate = true)
    val id: Long = 0,
    val name: String
)

@Entity(tableName = "customers")
data class CustomerEntity(
    @PrimaryKey(autoGenerate = true)
    val id: Long = 0,
    val name: String,
    val phone: String = "",
    val address: String = "",
    val totalDuePaise: Long = 0,
    val totalPaidPaise: Long = 0,
    val createdAt: Long = System.currentTimeMillis()
)

@Entity(tableName = "sales")
data class SaleEntity(
    @PrimaryKey(autoGenerate = true)
    val id: Long = 0,
    val invoiceNumber: String,
    val customerName: String = "Walk-in Customer",
    val customerPhone: String = "",
    val totalAmountPaise: Long = 0,
    val discountPaise: Long = 0,
    val paidAmountPaise: Long = 0,
    val paymentMethod: String = "Cash",
    val date: Long = System.currentTimeMillis(),
    val isSynced: Boolean = false
)

@Entity(tableName = "sale_items")
data class SaleItemEntity(
    @PrimaryKey(autoGenerate = true)
    val id: Long = 0,
    val saleId: Long,
    val productId: Long,
    val productName: String,
    val barcode: String = "",
    val quantity: Int = 1,
    val unitPricePaise: Long = 0,
    val subtotalPaise: Long = 0
)

@Entity(tableName = "expenses")
data class ExpenseEntity(
    @PrimaryKey(autoGenerate = true)
    val id: Long = 0,
    val category: String,
    val amountPaise: Long,
    val note: String = "",
    val date: Long = System.currentTimeMillis()
)

@Entity(tableName = "battery_units")
data class BatteryUnitEntity(
    @PrimaryKey(autoGenerate = true)
    val id: Long = 0,
    val brand: String,
    val model: String,
    val mah: Int = 0,
    val purchasePricePaise: Long = 0,
    val sellingPricePaise: Long = 0,
    val barcodeOrSerial: String = "",
    val status: String = "In Stock", // "In Stock", "Sold", "Defective"
    val warrantyMonths: Int = 6,
    val createdAt: Long = System.currentTimeMillis()
)
