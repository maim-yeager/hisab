package com.example.util

import java.text.NumberFormat
import java.util.Locale

object MoneyUtils {
    fun formatBDT(paise: Long): String {
        val taka = paise / 100.0
        val format = NumberFormat.getNumberInstance(Locale.US)
        format.minimumFractionDigits = if (paise % 100 == 0L) 0 else 2
        format.maximumFractionDigits = 2
        return "৳ " + format.format(taka)
    }

    fun toPaise(takaStr: String): Long {
        val clean = takaStr.trim().replace(",", "")
        val doubleVal = clean.toDoubleOrNull() ?: 0.0
        return Math.round(doubleVal * 100.0)
    }

    fun toTakaString(paise: Long): String {
        val taka = paise / 100.0
        return if (paise % 100 == 0L) {
            String.format(Locale.US, "%.0f", taka)
        } else {
            String.format(Locale.US, "%.2f", taka)
        }
    }
}
