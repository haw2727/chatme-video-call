import { useEffect, useRef, useState } from 'react';
import useAuthUser from './useAuthUser';
import { showToast } from '../components/Toast';

const useWebSocket = () => {
    const { authUser, isAuthenticated } = useAuthUser();
    const wsRef = useRef(null);
    const isAuthenticatedRef = useRef(isAuthenticated); // always-current ref — avoids stale closures
    const reconnectTimeoutRef = useRef(null);
    const heartbeatIntervalRef = useRef(null);

    const [isConnected, setIsConnected] = useState(false);
    const [incomingCall, setIncomingCall] = useState(null);

    // Keep ref in sync with state
    useEffect(() => {
        isAuthenticatedRef.current = isAuthenticated;
    }, [isAuthenticated]);

    const disconnect = () => {
        if (reconnectTimeoutRef.current) {
            clearTimeout(reconnectTimeoutRef.current);
            reconnectTimeoutRef.current = null;
        }
        if (heartbeatIntervalRef.current) {
            clearInterval(heartbeatIntervalRef.current);
            heartbeatIntervalRef.current = null;
        }
        if (wsRef.current) {
            wsRef.current.close(1000, 'User logout');
            wsRef.current = null;
        }
        setIsConnected(false);
        setIncomingCall(null);
    };

    const handleWebSocketMessage = (data) => {
        switch (data.type) {
            case 'connected':
                console.log('[WebSocket] Authenticated, userId:', data.userId);
                break;

            case 'call_invitation':
                setIncomingCall({
                    callId: data.callId,
                    caller: data.caller,
                    callType: data.callType,
                    participants: data.participants,
                    createdAt: new Date(data.createdAt),
                });
                showToast.info(`Incoming ${data.callType} call from ${data.caller.name}`, {
                    duration: 10000,
                    id: `call-${data.callId}`,
                });
                break;

            case 'call_response': {
                const msg = data.response === 'accept'
                    ? `${data.participant.name} accepted the call`
                    : `${data.participant.name} declined the call`;
                showToast.info(msg);
                break;
            }

            case 'call_ended':
                setIncomingCall(null);
                showToast.info(`Call ended by ${data.endedBy.name}`);
                break;

            case 'friend_request':
                showToast.info(`New friend request from ${data.data?.from?.fullName || 'someone'}`);
                if (window.queryClient) {
                    window.queryClient.invalidateQueries({ queryKey: ['friendRequest'] });
                }
                break;

            case 'friend_request_accepted':
                showToast.success(`${data.data?.from?.fullName || 'Someone'} accepted your friend request!`);
                if (window.queryClient) {
                    window.queryClient.invalidateQueries({ queryKey: ['userFriends'] });
                }
                break;

            case 'pong':
                break;

            case 'error':
                console.error('[WebSocket] Server error:', data.message);
                break;

            default:
                console.log('[WebSocket] Unknown message type:', data.type);
        }
    };

    const connect = () => {
        if (!isAuthenticatedRef.current || !authUser) return;
        // Don't open a second connection if one is already open
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) return;

        const token = document.cookie
            .split('; ')
            .find(row => row.startsWith('jwt='))
            ?.split('=')[1];

        if (!token) {
            console.warn('[WebSocket] No JWT token found');
            return;
        }

        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const wsUrl = `${protocol}//${window.location.host}/ws?token=${token}`;

        try {
            wsRef.current = new WebSocket(wsUrl);
        } catch (err) {
            console.error('[WebSocket] Failed to create connection:', err);
            return;
        }

        wsRef.current.onopen = () => {
            setIsConnected(true);
            heartbeatIntervalRef.current = setInterval(() => {
                if (wsRef.current?.readyState === WebSocket.OPEN) {
                    wsRef.current.send(JSON.stringify({ type: 'heartbeat' }));
                }
            }, 30000);
        };

        wsRef.current.onmessage = (event) => {
            try {
                handleWebSocketMessage(JSON.parse(event.data));
            } catch (err) {
                console.error('[WebSocket] Failed to parse message:', err);
            }
        };

        wsRef.current.onclose = (event) => {
            setIsConnected(false);
            if (heartbeatIntervalRef.current) {
                clearInterval(heartbeatIntervalRef.current);
                heartbeatIntervalRef.current = null;
            }
            // Only reconnect if still authenticated — read from ref to avoid stale closure
            if (event.code !== 1000 && isAuthenticatedRef.current) {
                reconnectTimeoutRef.current = setTimeout(connect, 3000);
            }
        };

        wsRef.current.onerror = () => {
            setIsConnected(false);
        };
    };

    // Single effect: connect on auth, disconnect on logout/unmount
    useEffect(() => {
        if (isAuthenticated && authUser) {
            connect();
        } else {
            disconnect();
        }
        return () => {
            disconnect();
        };
    }, [isAuthenticated, authUser?._id]);

    const sendMessage = (message) => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify(message));
            return true;
        }
        return false;
    };

    const clearIncomingCall = () => setIncomingCall(null);

    return { isConnected, incomingCall, sendMessage, clearIncomingCall, connect, disconnect };
};

export default useWebSocket;
