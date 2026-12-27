package com.example.orders

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.material.Button
import androidx.compose.material.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

@Composable
fun OrderActions(onSave: () -> Unit) {
    Box(modifier = Modifier.defaultMinSize(minWidth = 32.dp, minHeight = 32.dp)) {
        Button(onClick = onSave) {
            Text("Elevate 订单")
        }
    }
}
