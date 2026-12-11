package com.palchip.app

import android.net.Uri
import android.os.Bundle
import android.provider.OpenableColumns
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import org.json.JSONArray
import java.io.File
import java.text.DecimalFormat

private val PalBlue = Color(0xFF087BFF)
private val PalBlack = Color(0xFF000000)
private val PalCard = Color(0xFF0D1015)
private val PalMuted = Color(0xFF8C929D)
private val PalWhite = Color(0xFFFFFFFF)

class ChipNative {
    external fun nativeVersion(): String
    external fun nativeInitialize(root: String): Boolean
    external fun nativeStoreFile(root: String, name: String, sourcePath: String): String
    external fun nativeList(root: String): String
    external fun nativeExportFile(root: String, id: String, destinationPath: String): Boolean
    external fun nativeDelete(root: String, id: String): Boolean
    external fun nativeStats(root: String): LongArray
}

data class ChipFile(val id: String, val name: String, val size: Long)

class MainActivity : ComponentActivity() {
    companion object {
        init {
            System.loadLibrary("palchip_rust")
            System.loadLibrary("palchip_native")
        }
    }
    override fun onCreate(savedInstanceState: Bundle?) { super.onCreate(savedInstanceState); setContent { PalChipApp() } }
}

private enum class Page(val label: String, val icon: ImageVector) {
    Home("Accueil", Icons.Default.Home), Files("Fichiers", Icons.Default.Folder),
    Search("Recherche", Icons.Default.Search), Security("Sécurité", Icons.Default.Security), More("Plus", Icons.Default.MoreHoriz)
}

@Composable
private fun PalChipApp() {
    val context = LocalContext.current
    val engine = remember { ChipNative() }
    val vault = remember { File(context.filesDir, "palchip-vault").absolutePath }
    var page by remember { mutableStateOf(Page.Home) }
    var refresh by remember { mutableIntStateOf(0) }
    var query by remember { mutableStateOf("") }
    var message by remember { mutableStateOf<String?>(null) }
    var pendingExport by remember { mutableStateOf<ChipFile?>(null) }
    LaunchedEffect(Unit) { message = if (engine.nativeInitialize(vault)) engine.nativeVersion() else "Impossible d'initialiser PAL CHIP ENGINE" }
    val files = remember(refresh) { loadEntries(engine, vault) }
    val stats = remember(refresh) { runCatching { engine.nativeStats(vault) }.getOrDefault(longArrayOf(0,0,0)) }
    val picker = rememberLauncherForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { uris ->
        var saved = 0
        uris.forEach { uri ->
            val displayName = getDisplayName(context = context, uri = uri)
            val staged = File(context.cacheDir, "palchip-import-${System.nanoTime()}.tmp")
            runCatching {
                context.contentResolver.openInputStream(uri)?.use { input -> staged.outputStream().use { output -> input.copyTo(output, 1024 * 1024) } } ?: error("Lecture impossible")
                val id = engine.nativeStoreFile(vault, displayName, staged.absolutePath)
                if (id.isNotBlank()) saved++ else error("Le moteur n'a pas pu conserver $displayName")
            }.onFailure { message = it.message ?: "Erreur d'importation" }
            staged.delete()
        }
        refresh++
        if (saved > 0) message = "$saved fichier(s) conservé(s) dans PAL CHIP."
    }
    val exporter = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/octet-stream")) { uri ->
        val file = pendingExport
        if (uri != null && file != null) {
            val temp = File(context.cacheDir, "palchip-export-${System.nanoTime()}.tmp")
            val ok = engine.nativeExportFile(vault, file.id, temp.absolutePath)
            if (ok) runCatching { context.contentResolver.openOutputStream(uri)?.use { output -> temp.inputStream().use { it.copyTo(output, 1024 * 1024) } } ?: error("Destination inaccessible") }
                .onSuccess { message = "Fichier restauré : ${file.name}" }.onFailure { message = it.message }
            else message = "Vérification d'intégrité échouée : restauration annulée."
            temp.delete()
        }
        pendingExport = null
    }

    MaterialTheme(colorScheme = darkColorScheme(primary = PalBlue, background = PalBlack, surface = PalCard, onBackground = PalWhite, onSurface = PalWhite)) {
        Scaffold(containerColor = PalBlack, bottomBar = {
            NavigationBar(containerColor = PalBlack, contentColor = PalWhite) {
                Page.entries.forEach { item -> NavigationBarItem(selected = page == item, onClick = { page = item }, icon = { Icon(item.icon, null) }, label = { Text(item.label, fontSize = 10.sp) }, colors = NavigationBarItemDefaults.colors(selectedIconColor = PalBlue, selectedTextColor = PalBlue, indicatorColor = PalCard, unselectedIconColor = PalMuted, unselectedTextColor = PalMuted)) }
            }
        }) { padding ->
            Column(Modifier.fillMaxSize().padding(padding).background(PalBlack)) {
                when (page) {
                    Page.Home -> HomeScreen(files, stats, onFiles = { page = Page.Files }, onSearch = { page = Page.Search }, onAdd = { picker.launch(arrayOf("*/*")) }, onMore = { page = Page.More })
                    Page.Files -> FilesScreen(files, onAdd = { picker.launch(arrayOf("*/*")) }, onRestore = { pendingExport = it; exporter.launch(it.name) }, onDelete = { if (engine.nativeDelete(vault, it.id)) refresh++ else message = "Suppression impossible" })
                    Page.Search -> SearchScreen(files, query, { query = it }, onRestore = { pendingExport = it; exporter.launch(it.name) })
                    Page.Security -> InfoScreen("Sécurité", Icons.Default.Security, "Les archives restent dans le stockage privé de l'application.", listOf("Aucun serveur requis", "Chaque archive est vérifiée par somme de contrôle Rust", "Une archive altérée est refusée lors de la restauration", "Le chiffrement cryptographique sera ajouté dans une prochaine version"))
                    Page.More -> MoreScreen(engine.nativeVersion(), stats)
                }
            }
            message?.let { text -> AlertDialog(onDismissRequest = { message = null }, confirmButton = { TextButton(onClick = { message = null }) { Text("OK", color = PalBlue) } }, text = { Text(text, color = PalWhite) }, containerColor = PalCard) }
        }
    }
}

private fun loadEntries(engine: ChipNative, root: String): List<ChipFile> = runCatching {
    val json = JSONArray(engine.nativeList(root)); (0 until json.length()).map { i -> json.getJSONObject(i).let { ChipFile(it.getString("id"), it.getString("name"), it.getLong("size")) } }.sortedBy { it.name.lowercase() }
}.getOrDefault(emptyList())

private fun getDisplayName(context: android.content.Context, uri: Uri): String = context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c -> if (c.moveToFirst()) c.getString(0) else null } ?: "archive-${System.currentTimeMillis()}"

@Composable private fun TopBar(title: String) { Row(Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 16.dp), verticalAlignment = Alignment.CenterVertically) { Text(title, color = PalWhite, fontSize = 23.sp, fontWeight = FontWeight.Bold) } }
@Composable private fun HomeScreen(files: List<ChipFile>, stats: LongArray, onFiles: () -> Unit, onSearch: () -> Unit, onAdd: () -> Unit, onMore: () -> Unit) {
    val used = stats.getOrElse(0) { 0 }; val free = stats.getOrElse(1) { 0 }; val total = used + free; val percent = if (total > 0) used.toFloat() / total else 0f
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 16.dp), verticalAlignment = Alignment.CenterVertically) { Text("Pal Chip", color = PalWhite, fontSize = 23.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f)); IconButton(onClick = onMore) { Icon(Icons.Default.Settings, "Paramètres", tint = PalWhite) } }
        Row(Modifier.padding(horizontal = 20.dp).fillMaxWidth().clip(RoundedCornerShape(22.dp)).background(PalCard).border(1.dp, PalBlue.copy(alpha=.7f), RoundedCornerShape(22.dp)).padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
            Image(painterResource(R.drawable.pal_chip_logo), "Logo PAL CHIP", Modifier.size(76.dp).clip(RoundedCornerShape(18.dp))); Spacer(Modifier.width(14.dp))
            Column { Text("Pal Chip", color = PalWhite, fontSize = 22.sp, fontWeight = FontWeight.Bold); Text("Votre mémoire numérique", color = PalMuted, fontSize = 13.sp); Text("Conservez • Trouvez • Restaurez", color = PalBlue, fontSize = 11.sp) }
        }
        SectionTitle("Espace mémoire")
        CardPanel {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(108.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator(progress = { percent.coerceIn(0f,1f) }, modifier = Modifier.fillMaxSize(), color = PalBlue, trackColor = Color(0xFF25364D), strokeWidth = 9.dp); Text("${(percent*100).toInt()}%", color = PalWhite, fontSize = 21.sp, fontWeight = FontWeight.Bold) }
                Spacer(Modifier.width(20.dp)); Column { Text("Utilisé : ${formatBytes(used)}", color = PalWhite, fontSize = 14.sp); Spacer(Modifier.height(8.dp)); Text("Disponible : ${formatBytes(free)}", color = PalWhite, fontSize = 14.sp); Spacer(Modifier.height(8.dp)); Text("Archives : ${files.size}", color = PalBlue, fontSize = 14.sp, fontWeight = FontWeight.SemiBold) }
            }
            Text("Capacité basée sur l'espace réellement disponible dans le stockage privé.", color = PalMuted, fontSize = 11.sp)
        }
        SectionTitle("Accès rapide")
        Column(Modifier.padding(horizontal = 20.dp)) { Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) { ActionTile("Mes fichiers", Icons.Default.Folder, onFiles, Modifier.weight(1f)); ActionTile("Recherche", Icons.Default.Search, onSearch, Modifier.weight(1f)) }; Spacer(Modifier.height(12.dp)); Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) { ActionTile("Sécurité", Icons.Default.Security, onMore, Modifier.weight(1f)); ActionTile("Restauration", Icons.Default.Restore, onFiles, Modifier.weight(1f)) } }
        Button(onClick = onAdd, modifier = Modifier.fillMaxWidth().padding(20.dp).height(52.dp), colors = ButtonDefaults.buttonColors(containerColor = PalBlue), shape = RoundedCornerShape(16.dp)) { Icon(Icons.Default.Add, null); Spacer(Modifier.width(8.dp)); Text("Ajouter des fichiers", fontWeight = FontWeight.Bold) }
    }
}
@Composable private fun SectionTitle(text: String) { Text(text, color = PalWhite, fontSize = 17.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(start = 20.dp, top = 22.dp, bottom = 12.dp)) }
@Composable private fun CardPanel(content: @Composable ColumnScope.() -> Unit) { Column(Modifier.fillMaxWidth().padding(horizontal = 20.dp).clip(RoundedCornerShape(20.dp)).background(PalCard).border(1.dp, Color(0xFF202B3A), RoundedCornerShape(20.dp)).padding(18.dp), content = content) }
@Composable private fun ActionTile(label: String, icon: ImageVector, onClick: () -> Unit, modifier: Modifier = Modifier) { Card(onClick = onClick, modifier = modifier.height(105.dp), colors = CardDefaults.cardColors(containerColor = PalCard), shape = RoundedCornerShape(18.dp)) { Column(Modifier.fillMaxSize().padding(14.dp), verticalArrangement = Arrangement.Center, horizontalAlignment = Alignment.CenterHorizontally) { Icon(icon, null, tint = PalBlue, modifier = Modifier.size(30.dp)); Spacer(Modifier.height(8.dp)); Text(label, color = PalWhite, fontSize = 13.sp) } } }
@Composable private fun FilesScreen(files: List<ChipFile>, onAdd: () -> Unit, onRestore: (ChipFile) -> Unit, onDelete: (ChipFile) -> Unit) {
    Column(Modifier.fillMaxSize()) { Row(Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 16.dp), verticalAlignment = Alignment.CenterVertically) { Text("Mes fichiers", color = PalWhite, fontSize = 23.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f)); IconButton(onClick = onAdd) { Icon(Icons.Default.Add, "Ajouter", tint = PalBlue) } }
        if (files.isEmpty()) EmptyState("Aucune archive", "Ajoutez des fichiers pour les conserver dans PAL CHIP.", Icons.Default.FolderOpen)
        else LazyColumn(contentPadding = PaddingValues(horizontal = 16.dp, vertical = 8.dp)) { items(files, key = { it.id }) { file -> Row(Modifier.fillMaxWidth().padding(vertical = 6.dp).clip(RoundedCornerShape(14.dp)).background(PalCard).padding(10.dp), verticalAlignment = Alignment.CenterVertically) { Icon(Icons.Default.InsertDriveFile, null, tint = PalBlue, modifier = Modifier.size(28.dp)); Spacer(Modifier.width(10.dp)); Column(Modifier.weight(1f)) { Text(file.name, color = PalWhite, maxLines = 1, overflow = TextOverflow.Ellipsis); Text(formatBytes(file.size), color = PalMuted, fontSize = 12.sp) }; IconButton(onClick = { onRestore(file) }) { Icon(Icons.Default.Restore, "Restaurer", tint = PalBlue) }; IconButton(onClick = { onDelete(file) }) { Icon(Icons.Default.DeleteOutline, "Supprimer", tint = PalMuted) } } } }
    }
}
@Composable private fun SearchScreen(files: List<ChipFile>, query: String, onQuery: (String) -> Unit, onRestore: (ChipFile) -> Unit) {
    Column(Modifier.fillMaxSize()) { TopBar("Recherche"); OutlinedTextField(value = query, onValueChange = onQuery, modifier = Modifier.fillMaxWidth().padding(horizontal = 20.dp), placeholder = { Text("Rechercher dans Pal Chip…", color = PalMuted) }, leadingIcon = { Icon(Icons.Default.Search, null, tint = PalBlue) }, singleLine = true, shape = RoundedCornerShape(16.dp), colors = OutlinedTextFieldDefaults.colors(focusedTextColor = PalWhite, unfocusedTextColor = PalWhite, focusedBorderColor = PalBlue, unfocusedBorderColor = Color(0xFF263244), cursorColor = PalBlue))
        val matches = files.filter { it.name.contains(query, ignoreCase = true) }; Text("Résultats (${matches.size})", color = PalWhite, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(20.dp))
        if (matches.isEmpty()) EmptyState("Aucun résultat", "Essayez un autre nom de fichier.", Icons.Default.Search) else LazyColumn { items(matches, key = { it.id }) { file -> Row(Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 7.dp), verticalAlignment = Alignment.CenterVertically) { Icon(Icons.Default.InsertDriveFile, null, tint = PalBlue); Spacer(Modifier.width(12.dp)); Column(Modifier.weight(1f)) { Text(file.name, color = PalWhite); Text(formatBytes(file.size), color = PalMuted, fontSize = 12.sp) }; IconButton(onClick = { onRestore(file) }) { Icon(Icons.Default.Restore, "Restaurer", tint = PalBlue) } } } }
    }
}
@Composable private fun InfoScreen(title: String, icon: ImageVector, subtitle: String, points: List<String>) { Column(Modifier.fillMaxSize()) { TopBar(title); CardPanel { Icon(icon, null, tint = PalBlue, modifier = Modifier.size(42.dp)); Spacer(Modifier.height(12.dp)); Text(subtitle, color = PalWhite, fontSize = 16.sp); points.forEach { Row(Modifier.padding(top = 16.dp), verticalAlignment = Alignment.Top) { Icon(Icons.Default.CheckCircle, null, tint = PalBlue, modifier = Modifier.size(18.dp)); Spacer(Modifier.width(10.dp)); Text(it, color = PalMuted, fontSize = 13.sp) } } } } }
@Composable private fun MoreScreen(version: String, stats: LongArray) { Column(Modifier.fillMaxSize()) { TopBar("Plus"); CardPanel { Text("PAL CHIP DIGITAL ENGINE", color = PalBlue, fontWeight = FontWeight.Bold); Text(version, color = PalWhite, modifier = Modifier.padding(top = 8.dp)); Text("Archives : ${stats.getOrElse(2){0}}", color = PalMuted, fontSize = 12.sp); Text("C++17 Storage Engine + Rust integrity checks", color = PalMuted, fontSize = 12.sp, modifier = Modifier.padding(top = 8.dp)) } } }
@Composable private fun EmptyState(title: String, subtitle: String, icon: ImageVector) { Column(Modifier.fillMaxWidth().padding(40.dp), horizontalAlignment = Alignment.CenterHorizontally) { Icon(icon, null, tint = PalBlue, modifier = Modifier.size(48.dp)); Spacer(Modifier.height(12.dp)); Text(title, color = PalWhite, fontWeight = FontWeight.SemiBold); Text(subtitle, color = PalMuted, fontSize = 13.sp) } }
private fun formatBytes(bytes: Long): String { if (bytes < 1024) return "$bytes o"; val units = listOf("Ko", "Mo", "Go", "To"); var value = bytes.toDouble(); var i = -1; do { value /= 1024.0; i++ } while (value >= 1024 && i < units.lastIndex); return "${DecimalFormat("0.0").format(value)} ${units[i]}" }
