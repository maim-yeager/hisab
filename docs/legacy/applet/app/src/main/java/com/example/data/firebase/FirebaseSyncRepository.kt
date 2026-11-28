package com.example.data.firebase

import com.example.data.local.entity.*
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.ListenerRegistration
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.tasks.await

data class FirestoreProduct(
    val id: String = "",
    val name: String = "",
    val brand: String = "",
    val model: String = "",
    val category: String = "",
    val costPricePaise: Long = 0L,
    val sellingPricePaise: Long = 0L,
    val stockQuantity: Int = 0,
    val barcode: String = "",
    val productCode: String = "",
    val updatedAt: Long = 0L
)

data class FirestoreCustomer(
    val id: String = "",
    val name: String = "",
    val phone: String = "",
    val totalDuePaise: Long = 0L,
    val totalPaidPaise: Long = 0L
)

data class FirestoreExpense(
    val id: String = "",
    val category: String = "",
    val amountPaise: Long = 0L,
    val note: String = "",
    val date: Long = 0L
)

class FirebaseSyncRepository(
    private val firestore: FirebaseFirestore = FirebaseFirestore.getInstance()
) {
    private val productsCol get() = firestore.collection("products")
    private val customersCol get() = firestore.collection("customers")
    private val expensesCol get() = firestore.collection("expenses")
    private val salesCol get() = firestore.collection("sales")
    private val batteryCol get() = firestore.collection("battery_units")

    suspend fun syncProductToCloud(product: ProductEntity) {
        val auth = FirebaseAuth.getInstance()
        if (auth.currentUser == null) return
        try {
            val docId = if (product.barcode.isNotBlank()) {
                "bc_${product.barcode}"
            } else if (product.productCode.isNotBlank()) {
                "pc_${product.productCode}"
            } else {
                "prd_${product.id}_${product.createdAt}"
            }

            val data = hashMapOf(
                "name" to product.name,
                "brand" to product.brand,
                "model" to product.model,
                "category" to product.category,
                "costPricePaise" to product.costPricePaise,
                "sellingPricePaise" to product.sellingPricePaise,
                "stockQuantity" to product.stockQuantity,
                "barcode" to product.barcode,
                "productCode" to product.productCode,
                "updatedAt" to product.updatedAt
            )
            productsCol.document(docId).set(data).await()
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    suspend fun syncCustomerToCloud(customer: CustomerEntity) {
        val auth = FirebaseAuth.getInstance()
        if (auth.currentUser == null) return
        try {
            val docId = if (customer.phone.isNotBlank()) "cust_${customer.phone}" else "cust_${customer.id}"
            val data = hashMapOf(
                "name" to customer.name,
                "phone" to customer.phone,
                "totalDuePaise" to customer.totalDuePaise,
                "totalPaidPaise" to customer.totalPaidPaise
            )
            customersCol.document(docId).set(data).await()
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    suspend fun syncExpenseToCloud(expense: ExpenseEntity) {
        val auth = FirebaseAuth.getInstance()
        if (auth.currentUser == null) return
        try {
            val docId = "exp_${expense.id}_${expense.date}"
            val data = hashMapOf(
                "category" to expense.category,
                "amountPaise" to expense.amountPaise,
                "note" to expense.note,
                "date" to expense.date
            )
            expensesCol.document(docId).set(data).await()
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    fun observeLiveProducts(): Flow<List<FirestoreProduct>> = callbackFlow {
        var registration: ListenerRegistration? = null
        val auth = FirebaseAuth.getInstance()

        fun attach() {
            if (auth.currentUser != null) {
                registration?.remove()
                registration = productsCol.limit(200).addSnapshotListener { snapshot, error ->
                    if (error != null) {
                        trySend(emptyList())
                        return@addSnapshotListener
                    }
                    val list = snapshot?.documents?.mapNotNull { doc ->
                        doc.toObject(FirestoreProduct::class.java)?.copy(id = doc.id)
                    } ?: emptyList()
                    trySend(list)
                }
            } else {
                trySend(emptyList())
            }
        }

        val authListener = FirebaseAuth.AuthStateListener { attach() }
        auth.addAuthStateListener(authListener)
        attach()

        awaitClose {
            registration?.remove()
            auth.removeAuthStateListener(authListener)
        }
    }

    fun observeLiveCustomers(): Flow<List<FirestoreCustomer>> = callbackFlow {
        var registration: ListenerRegistration? = null
        val auth = FirebaseAuth.getInstance()

        fun attach() {
            if (auth.currentUser != null) {
                registration?.remove()
                registration = customersCol.limit(200).addSnapshotListener { snapshot, error ->
                    if (error != null) {
                        trySend(emptyList())
                        return@addSnapshotListener
                    }
                    val list = snapshot?.documents?.mapNotNull { doc ->
                        doc.toObject(FirestoreCustomer::class.java)?.copy(id = doc.id)
                    } ?: emptyList()
                    trySend(list)
                }
            } else {
                trySend(emptyList())
            }
        }

        val authListener = FirebaseAuth.AuthStateListener { attach() }
        auth.addAuthStateListener(authListener)
        attach()

        awaitClose {
            registration?.remove()
            auth.removeAuthStateListener(authListener)
        }
    }
}
