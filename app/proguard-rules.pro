# Tiletopia Android R8 / ProGuard rules (Google Play release)

# Preserve annotations, generics, and line numbers for Firebase Crashlytics stack traces.
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod,SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile

# Preserve WebView JavascriptInterface bridge (AndroidApp) and all annotated methods.
-keepattributes JavascriptInterface
-keepclassmembers class com.crownfall.mosaic.MainActivity$Bridge {
    @android.webkit.JavascriptInterface <methods>;
}
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}

# Keep Credential Manager / Google ID / Play In-App Updates entry points referenced reflectively.
-keep class androidx.credentials.** { *; }
-keep class com.google.android.libraries.identity.googleid.** { *; }
-keep class com.google.android.play.core.** { *; }
