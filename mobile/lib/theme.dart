import 'package:flutter/material.dart';

/// B2 Studio palette (PROD-005 revision 5). Names are kept from the earlier palette so every screen restyles.
class AppColors {
  static const ink = Color(0xFF1B1D3A);
  static const today = Color(0xFFFFB547);
  static const lateStrong = Color(0xFFC2380F);
  static const background = Color(0xFFEEF0F7);
  static const backgroundCombined = Color(0xFFEEF0F7);
  static const backgroundOffline = Color(0xFFE6E7EE);
  static const surface = Color(0xFFFFFFFF);
  static const text = ink;
  static const textMuted = Color(0xFF5A5E86);
  static const divider = Color(0xFFD9DCEA);
  static const border = Color(0xFF9DA2C8);
  static const primary = Color(0xFF2D5BFF);
  static const primaryHover = Color(0xFF1A36A8);
  static const primaryText = Color(0xFFFFFFFF);
  static const accent = primary;
  static const aqua = primary;
  static const aquaSoft = Color(0xFFDCE3FF);
  static const aquaTint = Color(0xFFEEF2FF);
  static const mintTint = Color(0xFFE3F1E8);
  static const lime = today;
  static const limeSoft = Color(0xFFFFE7BF);
  static const limeTint = Color(0xFFFFF4E0);
  static const onLime = ink;
  static const combinedSoft = Color(0xFFDCE3FF);
  static const combinedTint = Color(0xFFEEF2FF);
  static const danger = Color(0xFFA3300D);
  static const dangerBg = Color(0xFFF7E3DC);
  static const warning = Color(0xFF7A4A00);
  static const warningBg = Color(0xFFFFF4E0);
  static const info = primaryHover;
  static const infoBg = Color(0xFFE2E8FF);
  static const success = Color(0xFF237A48);
  static const successBg = Color(0xFFE3F1E8);
  static const neutral = Color(0xFF3F4370);
  static const neutralBg = Color(0xFFDFE2EF);
}

/// Bundled under the SIL Open Font License; see assets/fonts/OFL-*.txt.
class AppFonts {
  static const display = 'Gabarito';
  static const body = 'Golos Text';
}

ThemeData buildAppTheme() {
  return ThemeData(
    useMaterial3: true,
    fontFamily: AppFonts.body,
    colorScheme: const ColorScheme.light(
      primary: AppColors.primary,
      onPrimary: AppColors.primaryText,
      primaryContainer: AppColors.aquaTint,
      onPrimaryContainer: AppColors.text,
      secondary: AppColors.aqua,
      onSecondary: AppColors.text,
      tertiary: AppColors.lime,
      onTertiary: AppColors.onLime,
      surface: AppColors.surface,
      onSurface: AppColors.text,
      error: AppColors.danger,
      onError: Colors.white,
      outline: AppColors.border,
      outlineVariant: AppColors.divider,
    ),
    scaffoldBackgroundColor: AppColors.background,
    dividerColor: AppColors.divider,
    focusColor: AppColors.infoBg,
    textTheme: const TextTheme(
      bodyLarge: TextStyle(color: AppColors.text, fontSize: 16, height: 1.5),
      bodyMedium: TextStyle(color: AppColors.text, fontSize: 14, height: 1.5),
      bodySmall: TextStyle(
        color: AppColors.textMuted,
        fontSize: 14,
        height: 1.5,
      ),
      titleLarge: TextStyle(
        fontFamily: AppFonts.display,
        color: AppColors.text,
        fontSize: 30,
        fontWeight: FontWeight.w800,
      ),
      titleMedium: TextStyle(
        fontFamily: AppFonts.display,
        color: AppColors.text,
        fontSize: 18,
        fontWeight: FontWeight.w800,
      ),
      titleSmall: TextStyle(
        color: AppColors.text,
        fontSize: 16,
        fontWeight: FontWeight.w700,
      ),
      labelLarge: TextStyle(
        color: AppColors.text,
        fontSize: 14,
        fontWeight: FontWeight.w700,
      ),
    ),
    appBarTheme: const AppBarTheme(
      backgroundColor: Colors.transparent,
      foregroundColor: AppColors.text,
      elevation: 0,
      scrolledUnderElevation: 0,
      surfaceTintColor: Colors.transparent,
      toolbarHeight: 72,
      centerTitle: false,
      titleTextStyle: TextStyle(
        fontFamily: AppFonts.display,
        color: AppColors.text,
        fontSize: 18,
        fontWeight: FontWeight.w800,
      ),
    ),
    navigationBarTheme: NavigationBarThemeData(
      height: 80,
      backgroundColor: AppColors.ink,
      elevation: 0,
      surfaceTintColor: Colors.transparent,
      indicatorColor: AppColors.today,
      indicatorShape: const StadiumBorder(),
      labelBehavior: NavigationDestinationLabelBehavior.alwaysShow,
      labelTextStyle: WidgetStateProperty.resolveWith((states) {
        if (states.contains(WidgetState.selected)) {
          return const TextStyle(
            color: Colors.white,
            fontSize: 12,
            fontWeight: FontWeight.w800,
          );
        }
        return const TextStyle(
          color: Color(0xFFB9BCE0),
          fontSize: 12,
          fontWeight: FontWeight.w600,
        );
      }),
      iconTheme: WidgetStateProperty.resolveWith((states) {
        if (states.contains(WidgetState.selected)) {
          return const IconThemeData(color: AppColors.onLime);
        }
        return const IconThemeData(color: Color(0xFFB9BCE0));
      }),
    ),
    cardTheme: CardThemeData(
      color: AppColors.surface,
      elevation: 0,
      surfaceTintColor: Colors.transparent,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.only(
          topLeft: Radius.circular(4),
          topRight: Radius.circular(18),
          bottomRight: Radius.circular(18),
          bottomLeft: Radius.circular(18),
        ),
      ),
      margin: EdgeInsets.zero,
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: AppColors.surface,
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(16),
        borderSide: const BorderSide(color: AppColors.border, width: 1.5),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(16),
        borderSide: const BorderSide(color: AppColors.border, width: 1.5),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(16),
        borderSide: const BorderSide(color: AppColors.primary, width: 2),
      ),
      errorBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(16),
        borderSide: const BorderSide(color: AppColors.danger, width: 1.5),
      ),
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: AppColors.primary,
        foregroundColor: AppColors.primaryText,
        minimumSize: const Size(48, 48),
        padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
        shape: const StadiumBorder(),
        textStyle: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: AppColors.primaryHover,
        side: const BorderSide(color: AppColors.border, width: 1.5),
        minimumSize: const Size(48, 48),
        padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
        shape: const StadiumBorder(),
        textStyle: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(
        foregroundColor: AppColors.primaryHover,
        minimumSize: const Size(48, 48),
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
        textStyle: const TextStyle(fontWeight: FontWeight.w700),
      ),
    ),
    floatingActionButtonTheme: FloatingActionButtonThemeData(
      backgroundColor: AppColors.primary,
      foregroundColor: Colors.white,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.only(
          topLeft: Radius.circular(18),
          topRight: Radius.circular(18),
          bottomRight: Radius.circular(18),
          bottomLeft: Radius.circular(5),
        ),
      ),
    ),
    bottomSheetTheme: const BottomSheetThemeData(
      backgroundColor: AppColors.surface,
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(32)),
      ),
    ),
    dialogTheme: const DialogThemeData(
      backgroundColor: AppColors.surface,
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(32), bottom: Radius.circular(24))),
    ),
    snackBarTheme: const SnackBarThemeData(
      backgroundColor: AppColors.text,
      contentTextStyle: TextStyle(color: Colors.white, fontSize: 16),
      behavior: SnackBarBehavior.floating,
    ),
  );
}
