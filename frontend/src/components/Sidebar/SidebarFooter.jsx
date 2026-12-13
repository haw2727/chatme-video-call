import React, { useState } from 'react';
import { LogOut, Loader2, ChevronUp, ChevronDown, Moon, Sun } from 'lucide-react';
import { showToast } from '../Toast';

const DARK_THEMES = ['dark', 'synthwave', 'halloween', 'forest', 'black', 'luxury', 'dracula', 'night', 'coffee'];

const ThemeButton = ({ themeName, isCurrentTheme, onClick }) => {
    const isThemeDark = DARK_THEMES.includes(themeName);
    return (
        <button
            onClick={() => onClick(themeName)}
            className={`
                flex items-center justify-between px-3 py-2 rounded-md text-sm transition-colors w-full
                ${isCurrentTheme
                    ? 'bg-primary text-primary-content'
                    : 'hover:bg-base-200 text-base-content'
                }
            `}
        >
            <div className="flex items-center gap-2">
                {isThemeDark
                    ? <Moon className="w-3 h-3" />
                    : <Sun className="w-3 h-3" />
                }
                <span className="capitalize">{themeName}</span>
            </div>
            {isCurrentTheme && <div className="w-2 h-2 bg-primary-content rounded-full" />}
        </button>
    );
};

const SidebarFooter = ({
    theme,
    themes,
    popularThemes,
    showThemeSelector,
    onThemeToggle,
    onThemeChange,
    onLogout,
    isLoggingOut
}) => {
    const [showAllThemes, setShowAllThemes] = useState(false);

    const handleThemeChange = (newTheme) => {
        onThemeChange(newTheme);
        showToast.success(`Theme changed to ${newTheme}`);
    };

    const isDarkTheme = DARK_THEMES.includes(theme);

    // First 8 themes to show by default
    const defaultThemes = themes.slice(0, 8);
    const remainingThemes = themes.slice(8);

    return (
        <div className="p-4 border-t border-base-300 space-y-3">

            {/* Theme Selector */}
            <div className="relative">
                <button
                    onClick={onThemeToggle}
                    className="btn btn-ghost btn-sm w-full justify-between group"
                >
                    <div className="flex items-center gap-2">
                        {isDarkTheme ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                        <span className="capitalize">Theme: {theme}</span>
                    </div>
                    <ChevronUp className={`w-4 h-4 transition-transform ${showThemeSelector ? 'rotate-180' : ''}`} />
                </button>

                {/* Theme Dropdown */}
                {showThemeSelector && (
                    <div className="absolute bottom-full left-0 right-0 mb-2 bg-base-100 border border-base-300 rounded-lg shadow-xl z-50 overflow-hidden">

                        {/* Scrollable theme list */}
                        <div className="max-h-64 overflow-y-auto">

                            {/* Popular Themes */}
                            {popularThemes && popularThemes.length > 0 && (
                                <div className="p-2 border-b border-base-300">
                                    <div className="text-xs font-semibold text-base-content/60 uppercase tracking-wider mb-2 px-2">
                                        Popular
                                    </div>
                                    <div className="grid grid-cols-1 gap-1">
                                        {popularThemes.map((themeName) => (
                                            <ThemeButton
                                                key={themeName}
                                                themeName={themeName}
                                                isCurrentTheme={theme === themeName}
                                                onClick={handleThemeChange}
                                            />
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* All Themes — first 8 always visible */}
                            <div className="p-2">
                                <div className="grid grid-cols-1 gap-1">
                                    {defaultThemes.map((themeName) => (
                                        <ThemeButton
                                            key={themeName}
                                            themeName={themeName}
                                            isCurrentTheme={theme === themeName}
                                            onClick={handleThemeChange}
                                        />
                                    ))}

                                    {/* Remaining themes shown when expanded */}
                                    {showAllThemes && remainingThemes.map((themeName) => (
                                        <ThemeButton
                                            key={themeName}
                                            themeName={themeName}
                                            isCurrentTheme={theme === themeName}
                                            onClick={handleThemeChange}
                                        />
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Show more / Show less toggle — always visible outside scroll */}
                        {remainingThemes.length > 0 && (
                            <button
                                onClick={() => setShowAllThemes(!showAllThemes)}
                                className="w-full flex items-center justify-center gap-1 px-3 py-2 text-xs font-medium text-primary hover:bg-base-200 border-t border-base-300 transition-colors"
                            >
                                {showAllThemes ? (
                                    <>
                                        <ChevronUp className="w-3 h-3" />
                                        Show less
                                    </>
                                ) : (
                                    <>
                                        <ChevronDown className="w-3 h-3" />
                                        Show all {themes.length} themes
                                    </>
                                )}
                            </button>
                        )}
                    </div>
                )}
            </div>

            {/* App Info */}
            <div className="px-2 py-1 text-center">
                <div className="text-xs text-base-content/40">ChatMe v1.0.0</div>
            </div>

            {/* Logout Button */}
            <button
                onClick={onLogout}
                disabled={isLoggingOut}
                className="btn btn-ghost btn-sm w-full justify-start text-error hover:bg-error/10 hover:text-error"
            >
                {isLoggingOut ? (
                    <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Logging out...
                    </>
                ) : (
                    <>
                        <LogOut className="w-4 h-4 mr-2" />
                        Logout
                    </>
                )}
            </button>
        </div>
    );
};

export default SidebarFooter;
