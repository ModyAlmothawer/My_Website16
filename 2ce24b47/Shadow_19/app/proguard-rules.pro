# Keep Android framework and Compose metadata required by the app.
-keepattributes *Annotation*, Signature, InnerClasses, EnclosingMethod

# Preserve model names used by org.json parsing where relevant.
-keep class com.roro.shadow19.data.** { *; }
