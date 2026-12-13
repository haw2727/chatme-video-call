import React, { useState } from 'react';
import {
    User, Mail, Lock, Bell, Palette, Shield, Trash2,
    Save, Camera, MapPin, FileText, Globe, BookOpen, Eye, EyeOff
} from 'lucide-react';
import useAuthUser from '../hooks/useAuthUser';
import { useThemeStore } from '../store/useThemeStore';
import { showToast } from '../components/Toast';
import useLogout from '../hooks/useLogout';
import { axiosInstance } from '../lib/axios';
import { useQueryClient } from '@tanstack/react-query';

const SettingsPage = () => {
    const { authUser } = useAuthUser();
    const { theme, setTheme } = useThemeStore();
    const { mutate: logoutMutation } = useLogout();
    const queryClient = useQueryClient();

    const [activeTab, setActiveTab] = useState('profile');
    const [isSavingProfile, setIsSavingProfile] = useState(false);
    const [isChangingPassword, setIsChangingPassword] = useState(false);
    const [showCurrentPw, setShowCurrentPw] = useState(false);
    const [showNewPw, setShowNewPw] = useState(false);

    const [profileData, setProfileData] = useState({
        bio:             authUser?.bio             || '',
        location:        authUser?.location        || '',
        nativeLanguage:  authUser?.nativeLanguage  || '',
        learningLanguage:authUser?.learningLanguage|| '',
    });

    const [passwordData, setPasswordData] = useState({
        currentPassword: '',
        newPassword: '',
        confirmNewPassword: '',
    });

    const [notifications, setNotifications] = useState({
        friendRequests: true,
        messages:       true,
        videoCalls:     true,
        voiceCalls:     true,
    });

    const tabs = [
        { id: 'profile',       name: 'Profile',       icon: User    },
        { id: 'notifications', name: 'Notifications', icon: Bell    },
        { id: 'appearance',    name: 'Appearance',    icon: Palette },
        { id: 'privacy',       name: 'Privacy',       icon: Shield  },
        { id: 'account',       name: 'Account',       icon: Lock    },
    ];

    const themes = [
        'light','dark','cupcake','bumblebee','emerald','corporate','synthwave','retro',
        'cyberpunk','valentine','halloween','garden','forest','aqua','lofi','pastel',
        'fantasy','wireframe','black','luxury','dracula','cmyk','autumn','business',
        'acid','lemonade','night','coffee','winter',
    ];

    const handleProfileSave = async () => {
        setIsSavingProfile(true);
        try {
            const { data } = await axiosInstance.put('/users/profile', profileData);
            // Refresh auth user so sidebar name/bio updates
            queryClient.invalidateQueries({ queryKey: ['authUser'] });
            showToast.success('Profile updated successfully!');
        } catch (err) {
            showToast.error(err?.response?.data?.message || 'Failed to update profile');
        } finally {
            setIsSavingProfile(false);
        }
    };

    const handlePasswordChange = async (e) => {
        e.preventDefault();
        if (passwordData.newPassword !== passwordData.confirmNewPassword) {
            showToast.error('New passwords do not match');
            return;
        }
        if (passwordData.newPassword.length < 8) {
            showToast.error('New password must be at least 8 characters');
            return;
        }
        setIsChangingPassword(true);
        try {
            await axiosInstance.put('/auth/change-password', {
                currentPassword: passwordData.currentPassword,
                newPassword:     passwordData.newPassword,
            });
            setPasswordData({ currentPassword: '', newPassword: '', confirmNewPassword: '' });
            showToast.success('Password changed successfully!');
        } catch (err) {
            showToast.error(err?.response?.data?.message || 'Failed to change password');
        } finally {
            setIsChangingPassword(false);
        }
    };

    const handleNotificationChange = (key, value) => {
        setNotifications(prev => ({ ...prev, [key]: value }));
        showToast.success('Notification settings updated');
    };

    const handleDeleteAccount = () => {
        if (window.confirm('Are you sure you want to delete your account? This action cannot be undone.')) {
            if (window.confirm('This will permanently delete all your data. Are you absolutely sure?')) {
                showToast.error('Account deletion feature coming soon');
            }
        }
    };

    const renderTabContent = () => {
        switch (activeTab) {

            case 'profile':
                return (
                    <div className="space-y-6">
                        {/* Avatar */}
                        <div className="flex items-center gap-4 mb-6">
                            <div className="avatar">
                                <div className="w-20 h-20 rounded-full ring ring-primary ring-offset-base-100 ring-offset-2">
                                    <img src={authUser?.profilePic} alt={authUser?.fullName}
                                        onError={(e) => { e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(authUser?.fullName || 'User')}&background=random`; }} />
                                </div>
                            </div>
                            <div>
                                <p className="font-semibold text-lg">{authUser?.fullName}</p>
                                <p className="text-sm text-base-content/60">{authUser?.email}</p>
                                <button className="btn btn-outline btn-xs mt-2">
                                    <Camera className="w-3 h-3 mr-1" />
                                    Change Photo
                                </button>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {/* Bio */}
                            <div className="form-control md:col-span-2">
                                <label className="label"><span className="label-text font-medium flex items-center gap-1"><FileText className="w-4 h-4"/>Bio</span></label>
                                <textarea
                                    className="textarea textarea-bordered h-24"
                                    placeholder="Tell us about yourself..."
                                    value={profileData.bio}
                                    onChange={(e) => setProfileData(p => ({ ...p, bio: e.target.value }))}
                                />
                            </div>

                            {/* Location */}
                            <div className="form-control md:col-span-2">
                                <label className="label"><span className="label-text font-medium flex items-center gap-1"><MapPin className="w-4 h-4"/>Location</span></label>
                                <input
                                    type="text"
                                    className="input input-bordered"
                                    placeholder="City, Country"
                                    value={profileData.location}
                                    onChange={(e) => setProfileData(p => ({ ...p, location: e.target.value }))}
                                />
                            </div>

                            {/* Native Language */}
                            <div className="form-control">
                                <label className="label"><span className="label-text font-medium flex items-center gap-1"><Globe className="w-4 h-4"/>Native Language</span></label>
                                <input
                                    type="text"
                                    className="input input-bordered"
                                    placeholder="e.g. Amharic"
                                    value={profileData.nativeLanguage}
                                    onChange={(e) => setProfileData(p => ({ ...p, nativeLanguage: e.target.value }))}
                                />
                            </div>

                            {/* Learning Language */}
                            <div className="form-control">
                                <label className="label"><span className="label-text font-medium flex items-center gap-1"><BookOpen className="w-4 h-4"/>Learning Language</span></label>
                                <input
                                    type="text"
                                    className="input input-bordered"
                                    placeholder="e.g. English"
                                    value={profileData.learningLanguage}
                                    onChange={(e) => setProfileData(p => ({ ...p, learningLanguage: e.target.value }))}
                                />
                            </div>
                        </div>

                        <button onClick={handleProfileSave} disabled={isSavingProfile} className="btn btn-primary">
                            {isSavingProfile ? <span className="loading loading-spinner loading-sm mr-2" /> : <Save className="w-4 h-4 mr-2" />}
                            Save Changes
                        </button>
                    </div>
                );

            case 'notifications':
                return (
                    <div className="space-y-4">
                        <h3 className="text-lg font-semibold mb-4">Notification Preferences</h3>
                        {Object.entries(notifications).map(([key, value]) => (
                            <div key={key} className="flex items-center justify-between p-4 bg-base-200 rounded-lg">
                                <div>
                                    <h4 className="font-medium capitalize">{key.replace(/([A-Z])/g, ' $1')}</h4>
                                    <p className="text-sm opacity-70">
                                        {key === 'friendRequests' && 'Get notified when someone sends you a friend request'}
                                        {key === 'messages'       && 'Get notified when you receive new messages'}
                                        {key === 'videoCalls'     && 'Get notified when someone calls you for video chat'}
                                        {key === 'voiceCalls'     && 'Get notified when someone calls you for voice chat'}
                                    </p>
                                </div>
                                <input type="checkbox" className="toggle toggle-primary" checked={value}
                                    onChange={(e) => handleNotificationChange(key, e.target.checked)} />
                            </div>
                        ))}
                    </div>
                );

            case 'appearance':
                return (
                    <div className="space-y-6">
                        <h3 className="text-lg font-semibold mb-4">Theme Selection</h3>
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                            {themes.map((themeName) => (
                                <button
                                    key={themeName}
                                    onClick={() => { setTheme(themeName); showToast.success(`Theme: ${themeName}`); }}
                                    className={`btn btn-outline capitalize ${theme === themeName ? 'btn-active btn-primary' : ''}`}
                                >
                                    {themeName}
                                </button>
                            ))}
                        </div>
                    </div>
                );

            case 'privacy':
                return (
                    <div className="space-y-4">
                        <h3 className="text-lg font-semibold mb-4">Privacy Settings</h3>
                        <div className="space-y-4">
                            {[
                                { label: 'Profile Visibility', desc: 'Who can see your profile information' },
                                { label: 'Online Status',      desc: 'Show when you\'re online' },
                                { label: 'Read Receipts',      desc: 'Show when you\'ve read messages' },
                            ].map(({ label, desc }) => (
                                <div key={label} className="flex items-center justify-between p-4 bg-base-200 rounded-lg">
                                    <div>
                                        <h4 className="font-medium">{label}</h4>
                                        <p className="text-sm opacity-70">{desc}</p>
                                    </div>
                                    <input type="checkbox" className="toggle toggle-primary" defaultChecked />
                                </div>
                            ))}
                        </div>
                    </div>
                );

            case 'account':
                return (
                    <div className="space-y-6">
                        <h3 className="text-lg font-semibold mb-4">Change Password</h3>
                        <form onSubmit={handlePasswordChange} className="space-y-4 max-w-md">
                            {/* Current password */}
                            <div className="form-control">
                                <label className="label"><span className="label-text font-medium">Current Password</span></label>
                                <div className="relative">
                                    <input
                                        type={showCurrentPw ? 'text' : 'password'}
                                        className="input input-bordered w-full pr-10"
                                        placeholder="Enter current password"
                                        value={passwordData.currentPassword}
                                        onChange={(e) => setPasswordData(p => ({ ...p, currentPassword: e.target.value }))}
                                        required
                                    />
                                    <button type="button" onClick={() => setShowCurrentPw(v => !v)}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-base-content/40 hover:text-base-content">
                                        {showCurrentPw ? <EyeOff className="w-4 h-4"/> : <Eye className="w-4 h-4"/>}
                                    </button>
                                </div>
                            </div>

                            {/* New password */}
                            <div className="form-control">
                                <label className="label"><span className="label-text font-medium">New Password</span></label>
                                <div className="relative">
                                    <input
                                        type={showNewPw ? 'text' : 'password'}
                                        className="input input-bordered w-full pr-10"
                                        placeholder="At least 8 characters"
                                        value={passwordData.newPassword}
                                        onChange={(e) => setPasswordData(p => ({ ...p, newPassword: e.target.value }))}
                                        required
                                    />
                                    <button type="button" onClick={() => setShowNewPw(v => !v)}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-base-content/40 hover:text-base-content">
                                        {showNewPw ? <EyeOff className="w-4 h-4"/> : <Eye className="w-4 h-4"/>}
                                    </button>
                                </div>
                            </div>

                            {/* Confirm new password */}
                            <div className="form-control">
                                <label className="label"><span className="label-text font-medium">Confirm New Password</span></label>
                                <input
                                    type="password"
                                    className={`input input-bordered w-full ${passwordData.confirmNewPassword && passwordData.newPassword !== passwordData.confirmNewPassword ? 'input-error' : ''}`}
                                    placeholder="Repeat new password"
                                    value={passwordData.confirmNewPassword}
                                    onChange={(e) => setPasswordData(p => ({ ...p, confirmNewPassword: e.target.value }))}
                                    required
                                />
                                {passwordData.confirmNewPassword && passwordData.newPassword !== passwordData.confirmNewPassword && (
                                    <label className="label"><span className="label-text-alt text-error">Passwords do not match</span></label>
                                )}
                            </div>

                            <button type="submit" disabled={isChangingPassword} className="btn btn-primary">
                                {isChangingPassword ? <span className="loading loading-spinner loading-sm mr-2" /> : <Lock className="w-4 h-4 mr-2" />}
                                Change Password
                            </button>
                        </form>

                        <div className="divider"></div>

                        <div className="bg-error/10 p-4 rounded-lg">
                            <h4 className="font-medium text-error mb-2">Danger Zone</h4>
                            <p className="text-sm opacity-70 mb-4">Once you delete your account, there is no going back.</p>
                            <button onClick={handleDeleteAccount} className="btn btn-error btn-outline">
                                <Trash2 className="w-4 h-4 mr-2" />
                                Delete Account
                            </button>
                        </div>
                    </div>
                );

            default:
                return null;
        }
    };

    return (
        <div className="min-h-screen bg-base-100 p-4">
            <div className="max-w-6xl mx-auto">
                <div className="mb-8">
                    <h1 className="text-3xl font-bold mb-2">Settings</h1>
                    <p className="text-base-content/70">Manage your account and preferences</p>
                </div>

                <div className="flex flex-col lg:flex-row gap-6">
                    {/* Tab Sidebar */}
                    <div className="lg:w-64">
                        <div className="bg-base-200 rounded-lg p-2">
                            {tabs.map(({ id, name, icon: Icon }) => (
                                <button key={id} onClick={() => setActiveTab(id)}
                                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors text-left ${activeTab === id ? 'bg-primary text-primary-content' : 'hover:bg-base-300'}`}>
                                    <Icon className="w-5 h-5" />
                                    <span className="font-medium">{name}</span>
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Content */}
                    <div className="flex-1">
                        <div className="bg-base-200 rounded-lg p-6">
                            {renderTabContent()}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default SettingsPage;
