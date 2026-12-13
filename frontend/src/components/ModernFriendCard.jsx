import React, { useState } from 'react';
import { MessageCircle, MapPin, Clock, Dot, UserMinus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { axiosInstance } from '../lib/axios';
import { showToast } from './Toast';

const ModernFriendCard = ({ friend }) => {
    const queryClient = useQueryClient();
    const [confirmUnfriend, setConfirmUnfriend] = useState(false);

    const { mutate: removeFriend, isPending: isRemoving } = useMutation({
        mutationFn: () => axiosInstance.delete(`/users/friends/${friend._id}`),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['userFriends'] });
            showToast.success(`Removed ${friend.fullName} from friends`);
        },
        onError: () => {
            showToast.error('Failed to remove friend');
        },
    });

    const formatLastSeen = (lastSeen) => {
        if (!lastSeen) return null;
        const now = new Date();
        const diff = Math.floor((now - new Date(lastSeen)) / (1000 * 60));
        if (diff < 1)    return 'Just now';
        if (diff < 60)   return `${diff}m ago`;
        if (diff < 1440) return `${Math.floor(diff / 60)}h ago`;
        return `${Math.floor(diff / 1440)}d ago`;
    };

    return (
        <div className="group relative bg-gradient-to-br from-base-100 to-base-200 rounded-2xl p-4 border border-base-300/50 hover:border-primary/30 hover:shadow-lg transition-all duration-300 overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-secondary/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

            <div className="relative z-10 flex flex-col h-full">
                {/* Avatar + status */}
                <div className="flex flex-col items-center text-center mb-3">
                    <div className="relative mb-3">
                        <div className={`avatar ${friend.isOnline ? 'online' : 'offline'}`}>
                            <div className="w-14 h-14 rounded-full ring-2 ring-primary/20 ring-offset-2 ring-offset-base-100 group-hover:ring-primary/40 transition-all duration-300">
                                <img
                                    src={friend.profilePic || '/default-avatar.png'}
                                    alt={friend.fullName}
                                    className="object-cover"
                                    onError={(e) => {
                                        e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(friend.fullName || 'User')}&background=random&color=fff`;
                                    }}
                                />
                            </div>
                        </div>
                        <div className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-base-100 ${friend.isOnline ? 'bg-success' : 'bg-base-300'}`} />
                    </div>

                    <div className="w-full">
                        <h3 className="font-bold text-sm truncate mb-1 group-hover:text-primary transition-colors duration-300">
                            {friend.fullName}
                        </h3>
                        <div className="flex items-center justify-center text-xs text-base-content/60 mb-2">
                            {friend.isOnline ? (
                                <div className="flex items-center gap-1">
                                    <Dot className="w-3 h-3 text-success animate-pulse" />
                                    <span className="text-success font-medium">Online</span>
                                </div>
                            ) : (
                                <div className="flex items-center gap-1">
                                    <Clock className="w-3 h-3" />
                                    <span>{formatLastSeen(friend.lastSeen) || 'Offline'}</span>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Location */}
                {friend.location && (
                    <div className="flex items-center justify-center gap-1 text-xs text-base-content/50 mb-3">
                        <MapPin className="w-3 h-3" />
                        <span className="truncate">{friend.location}</span>
                    </div>
                )}

                {/* Bio */}
                {friend.bio && (
                    <p className="text-xs text-base-content/70 text-center line-clamp-2 mb-3 px-1">
                        {friend.bio}
                    </p>
                )}

                {/* Actions */}
                <div className="mt-auto space-y-2">
                    <Link
                        to={`/chat/${friend._id}`}
                        className="btn btn-primary btn-sm w-full text-xs h-8 min-h-8 rounded-lg shadow-sm hover:shadow-md transition-all duration-200 group/btn"
                    >
                        <MessageCircle className="w-3 h-3 mr-1 group-hover/btn:scale-110 transition-transform duration-200" />
                        Chat
                    </Link>

                    {/* Unfriend */}
                    {confirmUnfriend ? (
                        <div className="flex gap-1">
                            <button
                                onClick={() => removeFriend()}
                                disabled={isRemoving}
                                className="btn btn-error btn-xs flex-1"
                            >
                                {isRemoving ? <span className="loading loading-spinner loading-xs" /> : 'Confirm'}
                            </button>
                            <button
                                onClick={() => setConfirmUnfriend(false)}
                                className="btn btn-ghost btn-xs flex-1"
                            >
                                Cancel
                            </button>
                        </div>
                    ) : (
                        <button
                            onClick={() => setConfirmUnfriend(true)}
                            className="btn btn-ghost btn-xs w-full text-error hover:bg-error/10 hover:text-error"
                        >
                            <UserMinus className="w-3 h-3 mr-1" />
                            Unfriend
                        </button>
                    )}
                </div>
            </div>

            <div className="absolute inset-0 rounded-2xl bg-gradient-to-r from-primary/10 to-secondary/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />
        </div>
    );
};

export default ModernFriendCard;
