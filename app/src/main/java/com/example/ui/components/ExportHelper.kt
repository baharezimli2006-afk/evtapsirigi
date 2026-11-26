package com.example.ui.components

import android.content.Context
import android.content.Intent
import android.graphics.Paint
import android.graphics.pdf.PdfDocument
import androidx.core.content.FileProvider
import java.io.File
import java.io.FileOutputStream

object ExportHelper {

    fun exportCsvAndShare(
        context: Context,
        fileName: String,
        headers: List<String>,
        rows: List<List<String>>
    ): Result<Unit> = runCatching {
        val dir = File(context.cacheDir, "exports").apply { mkdirs() }
        val file = File(dir, "$fileName.csv")
        val sb = StringBuilder()
        // UTF-8 BOM so Excel displays Azerbaijani letters (ə, ı, ö, ü, ğ, ş, ç) properly
        sb.append('\uFEFF')
        sb.append(headers.joinToString(",") { escapeCsv(it) }).append('\n')
        rows.forEach { row ->
            sb.append(row.joinToString(",") { escapeCsv(it) }).append('\n')
        }
        file.writeText(sb.toString(), Charsets.UTF_8)
        shareFile(context, file, "text/csv", "Excel (CSV) hesabatını paylaş")
    }

    fun exportPdfAndShare(
        context: Context,
        fileName: String,
        title: String,
        subtitle: String,
        lines: List<String>
    ): Result<Unit> = runCatching {
        val dir = File(context.cacheDir, "exports").apply { mkdirs() }
        val file = File(dir, "$fileName.pdf")

        val pdf = PdfDocument()
        val pageWidth = 595
        val pageHeight = 842
        var pageNumber = 1
        var pageInfo = PdfDocument.PageInfo.Builder(pageWidth, pageHeight, pageNumber).create()
        var page = pdf.startPage(pageInfo)
        var canvas = page.canvas

        val titlePaint = Paint().apply {
            textSize = 18f
            isFakeBoldText = true
            color = android.graphics.Color.rgb(30, 58, 138)
        }
        val subtitlePaint = Paint().apply {
            textSize = 11f
            color = android.graphics.Color.rgb(71, 85, 105)
        }
        val bodyPaint = Paint().apply {
            textSize = 11f
            color = android.graphics.Color.rgb(15, 23, 42)
        }

        var y = 48f
        canvas.drawText(title, 40f, y, titlePaint)
        y += 22f
        canvas.drawText(subtitle, 40f, y, subtitlePaint)
        y += 26f

        val wrappedLines = lines.flatMap { wrapPdfLine(it, 78) }
        wrappedLines.forEach { line ->
            if (y > pageHeight - 48) {
                pdf.finishPage(page)
                pageNumber++
                pageInfo = PdfDocument.PageInfo.Builder(pageWidth, pageHeight, pageNumber).create()
                page = pdf.startPage(pageInfo)
                canvas = page.canvas
                y = 48f
            }
            canvas.drawText(line, 40f, y, bodyPaint)
            y += 18f
        }

        pdf.finishPage(page)
        FileOutputStream(file).use { out ->
            pdf.writeTo(out)
        }
        pdf.close()
        shareFile(context, file, "application/pdf", "PDF hesabatını paylaş")
    }

    private fun wrapPdfLine(text: String, maxChars: Int): List<String> {
        if (text.length <= maxChars) return listOf(text)
        val result = mutableListOf<String>()
        var remaining = text
        while (remaining.length > maxChars) {
            val breakIdx = remaining.lastIndexOf(' ', maxChars).takeIf { it > 0 } ?: maxChars
            result.add(remaining.substring(0, breakIdx).trimEnd())
            remaining = remaining.substring(breakIdx).trimStart()
        }
        if (remaining.isNotEmpty()) result.add(remaining)
        return result
    }

    private fun shareFile(context: Context, file: File, mimeType: String, chooserTitle: String) {
        val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
        val intent = Intent(Intent.ACTION_SEND).apply {
            type = mimeType
            putExtra(Intent.EXTRA_STREAM, uri)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        val chooser = Intent.createChooser(intent, chooserTitle).apply {
            if (context !is android.app.Activity) {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
        }
        try {
            context.startActivity(chooser)
        } catch (e: android.content.ActivityNotFoundException) {
            throw IllegalStateException("Faylı paylaşmaq üçün uyğun tətbiq tapılmadı.", e)
        }
    }

    private fun escapeCsv(value: String): String {
        val escaped = value.replace("\"", "\"\"")
        return "\"$escaped\""
    }
}
