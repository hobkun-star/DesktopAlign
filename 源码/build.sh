#!/bin/zsh
set -euo pipefail

source_dir=${0:A:h}
output_dir=${source_dir:h}
app="${1:-$output_dir/桌面图标对齐.app}"
plist="$app/Contents/Info.plist"

/usr/bin/osacompile -l JavaScript -o "$app" "$source_dir/DesktopAlign.js"

set_plist_string() {
    if /usr/bin/plutil -extract "$1" raw "$plist" >/dev/null 2>&1; then
        /usr/bin/plutil -replace "$1" -string "$2" "$plist"
    else
        /usr/bin/plutil -insert "$1" -string "$2" "$plist"
    fi
}

set_plist_string CFBundleIdentifier local.codex.desktop-align
set_plist_string CFBundleDisplayName "桌面图标对齐"
set_plist_string CFBundleShortVersionString 1.2
set_plist_string CFBundleVersion 4
set_plist_string LSApplicationCategoryType public.app-category.utilities
set_plist_string NSAppleEventsUsageDescription "读取和调整访达桌面图标的位置。"

/bin/cp "$output_dir/图标/DesktopAlign.icns" "$app/Contents/Resources/DesktopAlign.icns"
set_plist_string CFBundleIconFile DesktopAlign.icns
if /usr/bin/plutil -extract CFBundleIconName raw "$plist" >/dev/null 2>&1; then
    /usr/bin/plutil -remove CFBundleIconName "$plist"
fi

for permission in AppleMusic Calendars Camera Contacts HomeKit Microphone PhotoLibrary Reminders Siri SystemAdministration; do
    key="NS${permission}UsageDescription"
    if /usr/bin/plutil -extract "$key" raw "$plist" >/dev/null 2>&1; then
        /usr/bin/plutil -remove "$key" "$plist"
    fi
done

/usr/bin/plutil -lint "$plist"
/usr/bin/codesign --force --sign - "$app"
/usr/bin/codesign --verify --strict "$app"
