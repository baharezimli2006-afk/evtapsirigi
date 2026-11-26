package com.example.ui.auth

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.rounded.Badge
import androidx.compose.material.icons.rounded.FamilyRestroom
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.School
import androidx.compose.material.icons.rounded.VerifiedUser
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.data.model.UserRole
import com.example.ui.components.EduCard
import com.example.ui.components.ErrorBanner

@Composable
fun RoleOnboardingScreen(
    defaultName: String,
    email: String,
    isBusy: Boolean,
    errorMessage: String?,
    onRegister: (
        fullName: String,
        role: UserRole,
        teacherCode: String?,
        subject: String?,
        gradeLevel: String?,
        parentChildLinkCode: String?
    ) -> Unit,
    onSignOut: () -> Unit
) {
    var fullName by remember { mutableStateOf(defaultName) }
    var selectedRole by remember { mutableStateOf(UserRole.STUDENT) }
    var teacherCode by remember { mutableStateOf("") }
    var subject by remember { mutableStateOf("Biologiya") }
    var gradeLevel by remember { mutableStateOf("8A") }
    var parentChildLinkCode by remember { mutableStateOf("") }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .systemBarsPadding(),
        contentAlignment = Alignment.TopCenter
    ) {
        Column(
            modifier = Modifier
                .widthIn(max = 600.dp)
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Hesab qeydiyyatı",
                        style = MaterialTheme.typography.headlineMedium,
                        color = MaterialTheme.colorScheme.onBackground
                    )
                    Text(
                        text = email,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                IconButton(onClick = onSignOut) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Rounded.Logout,
                        contentDescription = "Çıxış"
                    )
                }
            }

            if (errorMessage != null) {
                ErrorBanner(message = errorMessage)
            }

            EduCard {
                Text(
                    text = "Şəxsi məlumatlar",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold
                )
                Spacer(Modifier.height(10.dp))
                OutlinedTextField(
                    value = fullName,
                    onValueChange = { fullName = it },
                    label = { Text("Ad və Soyad") },
                    leadingIcon = { Icon(Icons.Rounded.Person, contentDescription = null) },
                    singleLine = true,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("onboarding_name_input")
                )

                Spacer(Modifier.height(16.dp))
                Text(
                    text = "Rolunuzu seçin",
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.SemiBold
                )
                Spacer(Modifier.height(8.dp))
                @OptIn(ExperimentalLayoutApi::class)
                FlowRow(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    UserRole.entries.forEach { role ->
                        FilterChip(
                            selected = selectedRole == role,
                            onClick = { selectedRole = role },
                            label = { Text(role.labelAz) },
                            leadingIcon = {
                                val icon = when (role) {
                                    UserRole.TEACHER -> Icons.Rounded.School
                                    UserRole.STUDENT -> Icons.Rounded.Badge
                                    UserRole.PARENT -> Icons.Rounded.FamilyRestroom
                                }
                                Icon(icon, contentDescription = null, modifier = Modifier.size(18.dp))
                            },
                            modifier = Modifier.testTag("role_chip_${role.name.lowercase()}")
                        )
                    }
                }

                Spacer(Modifier.height(14.dp))

                when (selectedRole) {
                    UserRole.TEACHER -> {
                        OutlinedTextField(
                            value = teacherCode,
                            onValueChange = { teacherCode = it },
                            label = { Text("Müəllim təsdiq kodu") },
                            supportingText = {
                                Text("Təhlükəsizlik yoxlaması üçün məktəb kodu tələb olunur (test kodu: EDU-2026)")
                            },
                            leadingIcon = { Icon(Icons.Rounded.VerifiedUser, contentDescription = null) },
                            singleLine = true,
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("teacher_code_input")
                        )
                        Spacer(Modifier.height(10.dp))
                        OutlinedTextField(
                            value = subject,
                            onValueChange = { subject = it },
                            label = { Text("Tədris etdiyiniz əsas fənn") },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }

                    UserRole.STUDENT -> {
                        OutlinedTextField(
                            value = gradeLevel,
                            onValueChange = { gradeLevel = it },
                            label = { Text("Sinfiniz (məs: 8A)") },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth()
                        )
                        Spacer(Modifier.height(6.dp))
                        Text(
                            text = "Qeydiyyatdan sonra valideyninizin qoşulması üçün sizə unikal əlaqə kodu yaradılacaq.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }

                    UserRole.PARENT -> {
                        OutlinedTextField(
                            value = parentChildLinkCode,
                            onValueChange = { parentChildLinkCode = it.uppercase() },
                            label = { Text("Övladınızın şagird kodu (məs: ST4829)") },
                            supportingText = {
                                Text("İstəsəniz kodu sonra da Profil bölməsindən əlavə edə bilərsiniz.")
                            },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                }

                Spacer(Modifier.height(18.dp))

                Button(
                    onClick = {
                        onRegister(
                            fullName,
                            selectedRole,
                            teacherCode.takeIf { selectedRole == UserRole.TEACHER },
                            subject.takeIf { selectedRole == UserRole.TEACHER },
                            gradeLevel.takeIf { selectedRole == UserRole.STUDENT },
                            parentChildLinkCode.takeIf { selectedRole == UserRole.PARENT }
                        )
                    },
                    enabled = !isBusy && fullName.trim().length >= 2,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(50.dp)
                        .testTag("complete_registration_button")
                ) {
                    if (isBusy) {
                        CircularProgressIndicator(
                            modifier = Modifier.size(20.dp),
                            color = MaterialTheme.colorScheme.onPrimary,
                            strokeWidth = 2.dp
                        )
                        Spacer(Modifier.width(8.dp))
                        Text("Yaradılır...")
                    } else {
                        Text("Qeydiyyatı tamamla")
                    }
                }
            }
        }
    }
}
