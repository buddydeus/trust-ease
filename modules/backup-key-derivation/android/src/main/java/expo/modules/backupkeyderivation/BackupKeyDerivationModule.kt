package expo.modules.backupkeyderivation

import android.os.Build
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

class BackupKeyDerivationModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("BackupKeyDerivation")

    AsyncFunction("deriveKey") Coroutine { passwordUtf8: ByteArray, salt: ByteArray ->
      withContext(Dispatchers.Default) {
        deriveBackupKey(passwordUtf8, salt, Build.VERSION.SDK_INT)
      }
    }
  }
}
