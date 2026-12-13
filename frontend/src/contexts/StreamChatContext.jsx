import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { StreamChat } from 'stream-chat';
import { useQuery } from '@tanstack/react-query';
import { getStreamToken } from '../lib/api';
import useAuthUser from '../hooks/useAuthUser';

const STREAM_API_KEY = import.meta.env.VITE_STREAM_API_KEY;

const StreamChatContext = createContext();

export const useStreamChat = () => {
    const context = useContext(StreamChatContext);
    if (!context) {
        throw new Error('useStreamChat must be used within a StreamChatProvider');
    }
    return context;
};

export const StreamChatProvider = ({ children }) => {
    const { authUser, isAuthenticated } = useAuthUser();
    const [chatClient, setChatClient] = useState(null);
    const [isConnecting, setIsConnecting] = useState(false);
    const [isConnected, setIsConnected] = useState(false);

    // Track connection state in a ref to avoid stale closure bugs
    const connectingRef = useRef(false);

    const { data: token, isLoading: tokenLoading, error: tokenError } = useQuery({
        queryKey: ['streamToken'],
        queryFn: () => getStreamToken(),
        enabled: isAuthenticated && !!authUser,
        retry: 3,
        retryDelay: 1000,
        staleTime: 10 * 60 * 1000, // 10 minutes — token is long-lived
    });

    useEffect(() => {
        // Not ready yet
        if (!isAuthenticated || !authUser || tokenLoading) return;
        // Token fetch failed or returned null
        if (!token) return;
        // Already connecting (use ref to avoid stale closure)
        if (connectingRef.current) return;

        const client = StreamChat.getInstance(STREAM_API_KEY);

        // Already connected as this user — nothing to do
        if (client.userID === authUser._id) {
            setChatClient(client);
            setIsConnected(true);
            return;
        }

        let cancelled = false;
        connectingRef.current = true;
        setIsConnecting(true);

        const connect = async () => {
            try {
                // Disconnect any previous user on this singleton
                if (client.userID) {
                    await client.disconnectUser();
                }

                await client.connectUser(
                    {
                        id: authUser._id,
                        name: authUser.fullName,
                        image: authUser.profilePic || '',
                    },
                    token
                );

                if (!cancelled) {
                    setChatClient(client);
                    setIsConnected(true);
                    console.log('[StreamChat] Connected as', authUser._id);
                }
            } catch (error) {
                console.error('[StreamChat] Connection error:', error);
                if (!cancelled) {
                    setChatClient(null);
                    setIsConnected(false);
                }
            } finally {
                connectingRef.current = false;
                if (!cancelled) setIsConnecting(false);
            }
        };

        connect();

        return () => {
            cancelled = true;
        };
    }, [authUser?._id, token, isAuthenticated, tokenLoading]);

    // Disconnect on logout
    useEffect(() => {
        if (!isAuthenticated && chatClient) {
            chatClient.disconnectUser().catch(console.error);
            setChatClient(null);
            setIsConnected(false);
            connectingRef.current = false;
            console.log('[StreamChat] Disconnected on logout');
        }
    }, [isAuthenticated]);

    const reconnect = () => {
        connectingRef.current = false;
        setIsConnected(false);
        setIsConnecting(false);
        setChatClient(null);
    };

    return (
        <StreamChatContext.Provider value={{ chatClient, isConnecting, isConnected, tokenError, reconnect }}>
            {children}
        </StreamChatContext.Provider>
    );
};
