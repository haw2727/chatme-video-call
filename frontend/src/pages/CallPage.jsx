import React, { useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { Navigate, useNavigate } from 'react-router-dom';
import useAuthUser from '../hooks/useAuthUser';
import { useQuery } from '@tanstack/react-query';
import { getStreamToken, getCallDetails } from '../lib/api';
import {
  StreamVideo,
  StreamVideoClient,
  StreamCall,
  SpeakerLayout,
  CallControls,
  StreamTheme,
  useCallStateHooks,
  useCall,
  CallingState,
  ParticipantView,
} from '@stream-io/video-react-sdk';

import '@stream-io/video-react-sdk/dist/css/styles.css';
import toast from 'react-hot-toast';
import PageLoader from '../components/PageLoader';
import {
  Phone,
  PhoneOff,
  Video,
  VideoOff,
  Mic,
  MicOff,
  Users,
  Settings,
  ArrowLeft,
  Monitor
} from 'lucide-react';
import { Link } from 'react-router-dom';

const STREAM_API_KEY = import.meta.env.VITE_STREAM_API_KEY;

function CallPage() {
  const { id: callId } = useParams();
  const [searchParams] = useSearchParams();
  const [client, setClient] = useState(null);
  const [call, setCall] = useState(null);
  const [isConnecting, setIsConnecting] = useState(true);
  const [callType, setCallType] = useState('video');
  const [friendIds, setFriendIds] = useState([]);
  const [callData, setCallData] = useState(null);

  const { authUser, isLoading } = useAuthUser();

  const { data: tokenData } = useQuery({
    queryKey: ["streamToken"],
    queryFn: getStreamToken,
    enabled: !!authUser,
  });

  // Get call details from backend (optional - fallback if not available)
  const { data: callDetailsData, error: callDetailsError } = useQuery({
    queryKey: ["callDetails", callId],
    queryFn: () => getCallDetails(callId),
    enabled: !!callId && !!authUser,
    retry: false, // Don't retry on 404
    refetchOnWindowFocus: false,
  });

  // Check if call details failed to load (404 error)
  const callNotFound = callDetailsError?.response?.status === 404;

  useEffect(() => {
    let videoClientInstance = null;
    let callInstance = null;
    let cancelled = false;

    const initCall = async () => {
      if (!authUser) return;
      if (tokenData === undefined) return;
      if (!tokenData || !callId) {
        setIsConnecting(false);
        if (!tokenData) toast.error("Unable to get Stream token for call");
        return;
      }

      // Resolve participants inline — no separate state needed
      const type     = searchParams.get('type') || 'video';
      const friends  = searchParams.get('friends') || '';
      const resolvedCallType = type;
      setCallType(type);

      let resolvedFriendIds = [];
      if (callDetailsData?.success && callDetailsData.callData) {
        const info = callDetailsData.callData;
        setCallData(info);
        const ids = (info.participants?.map(p => p.id) || []);
        if (info.caller?.id) ids.push(info.caller.id);
        resolvedFriendIds = ids.filter(id => id !== authUser._id);
      } else if (friends) {
        resolvedFriendIds = friends.split(',').filter(id => id && id !== authUser._id);
      }
      setFriendIds(resolvedFriendIds);

      try {
        // Request media permissions
        try {
          const constraints = resolvedCallType === 'video' ? { audio: true, video: true } : { audio: true, video: false };
          const stream = await navigator.mediaDevices.getUserMedia(constraints);
          stream.getTracks().forEach(track => track.stop());
        } catch (permissionError) {
          let errorMessage = 'Media access is required for calls.';
          if (permissionError.name === 'NotAllowedError') {
            errorMessage = `${resolvedCallType === 'video' ? 'Camera and microphone' : 'Microphone'} access was denied. Please allow access in your browser settings.`;
          } else if (permissionError.name === 'NotFoundError') {
            errorMessage = `No ${resolvedCallType === 'video' ? 'camera or microphone' : 'microphone'} found.`;
          } else if (permissionError.name === 'NotReadableError') {
            errorMessage = `${resolvedCallType === 'video' ? 'Camera or microphone' : 'Microphone'} is already in use.`;
          }
          toast.error(errorMessage);
          setIsConnecting(false);
          return;
        }

        const user = { id: authUser._id, name: authUser.fullName, image: authUser.profilePic };
        const videoClient = new StreamVideoClient({ apiKey: STREAM_API_KEY, user, token: tokenData });
        videoClientInstance = videoClient;

        const callInstanceLocal = videoClient.call('default', callId);
        callInstance = callInstanceLocal;

        const members = resolvedFriendIds.length > 0
          ? [{ user_id: authUser._id }, ...resolvedFriendIds.map(id => ({ user_id: id }))]
          : [{ user_id: authUser._id }];

        await callInstanceLocal.join({ create: true, data: { members } });
        await new Promise(resolve => setTimeout(resolve, 1000));

        try {
          if (callInstanceLocal.microphone) await callInstanceLocal.microphone.enable();
          if (resolvedCallType === 'video' && callInstanceLocal.camera) await callInstanceLocal.camera.enable();
        } catch (deviceError) {
          console.warn('Device setup warning:', deviceError);
          toast.warning('Some media devices may not be working properly');
        }

        if (cancelled) return;
        setClient(videoClient);
        setCall(callInstanceLocal);
        toast.success(`${resolvedCallType === 'video' ? 'Video' : 'Voice'} call started!`);
      } catch (error) {
        console.error('Error joining call:', error);
        toast.error('Could not join the call. Please try again.');
      } finally {
        if (!cancelled) setIsConnecting(false);
      }
    };

    initCall();

    return () => {
      cancelled = true;
      (async () => {
        try {
          if (callInstance?.leave) await callInstance.leave();
          if (videoClientInstance?.disconnect) await videoClientInstance.disconnect();
        } catch (err) {
          console.warn('Error during call cleanup', err);
        } finally {
          setClient(null);
          setCall(null);
        }
      })();
    };
  }, [tokenData, authUser, callId, searchParams, callDetailsData, callNotFound]);

  if (isLoading || isConnecting) return <PageLoader />;

  return (
    <div className='h-full bg-gray-900 relative'>
      {client && call ? (
        <StreamVideo client={client}>
          <StreamCall call={call}>
            <CallContent callType={callType} friendIds={friendIds} />
          </StreamCall>
        </StreamVideo>
      ) : (
        <div className='flex items-center justify-center h-full text-white'>
          <div className="text-center">
            <div className="loading loading-spinner loading-lg mb-4"></div>
            <p>Could not initialize call. Please refresh or try again later.</p>
            <Link to="/" className="btn btn-primary mt-4">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Call Selection
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}

const CallContent = ({ callType, friendIds }) => {
  const { useCallCallingState, useParticipants, useLocalParticipant } = useCallStateHooks();
  const call = useCall();
  const callingState = useCallCallingState();
  const participants = useParticipants();
  const localParticipant = useLocalParticipant();
  const navigate = useNavigate();

  const [isVideoEnabled, setIsVideoEnabled] = useState(callType === 'video');
  const [isAudioEnabled, setIsAudioEnabled] = useState(true);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  const [callStartTime, setCallStartTime] = useState(null);

  useEffect(() => {
    if (callingState === CallingState.LEFT) {
      navigate("/");
      toast.success("Call ended");
    }
  }, [callingState, navigate]);

  // Call duration timer
  useEffect(() => {
    if (callingState === CallingState.JOINED && !callStartTime) {
      setCallStartTime(Date.now());
    }
  }, [callingState, callStartTime]);

  useEffect(() => {
    let interval;
    if (callStartTime && callingState === CallingState.JOINED) {
      interval = setInterval(() => {
        setCallDuration(Math.floor((Date.now() - callStartTime) / 1000));
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [callStartTime, callingState]);

  // Format call duration
  const formatDuration = (seconds) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  };

  const toggleVideo = async () => {
    try {
      if (call?.camera) {
        if (isVideoEnabled) {
          await call.camera.disable();
          setIsVideoEnabled(false);
          toast.info('Camera turned off');
        } else {
          await call.camera.enable();
          setIsVideoEnabled(true);
          toast.info('Camera turned on');
        }
      }
    } catch (error) {
      console.error('Error toggling video:', error);
      toast.error('Failed to toggle camera');
    }
  };

  const toggleAudio = async () => {
    try {
      if (call?.microphone) {
        if (isAudioEnabled) {
          await call.microphone.disable();
          setIsAudioEnabled(false);
          toast.info('Microphone muted');
        } else {
          await call.microphone.enable();
          setIsAudioEnabled(true);
          toast.info('Microphone unmuted');
        }
      }
    } catch (error) {
      console.error('Error toggling audio:', error);
      toast.error('Failed to toggle microphone');
    }
  };

  const toggleScreenShare = async () => {
    try {
      if (isScreenSharing) {
        if (call?.screenShare) await call.screenShare.disable();
        setIsScreenSharing(false);
        toast.success('Screen sharing stopped');
      } else {
        if (call?.screenShare) await call.screenShare.enable();
        setIsScreenSharing(true);
        toast.success('Screen sharing started');
      }
    } catch (error) {
      console.error('Screen share error:', error);
      toast.error('Could not toggle screen sharing');
    }
  };

  const endCall = async () => {
    try {
      if (call) {
        await call.leave();
        toast.success('Call ended');
      }
      navigate("/");
    } catch (error) {
      console.error('Error ending call:', error);
      navigate("/");
    }
  };

  if (callingState === CallingState.JOINING) {
    return (
      <div className="flex items-center justify-center h-full text-white">
        <div className="text-center">
          <div className="loading loading-spinner loading-lg mb-4"></div>
          <h2 className="text-2xl font-bold mb-2">Joining Call...</h2>
          <p className="text-gray-300">
            {callType === 'video' ? 'Video' : 'Voice'} call with {friendIds.length} friend(s)
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-gray-900 text-white">
      {/* Call Header */}
      <div className="flex items-center justify-between p-4 bg-gray-800/50 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            {callType === 'video' ? (
              <Video className="w-5 h-5 text-green-400" />
            ) : (
              <Phone className="w-5 h-5 text-blue-400" />
            )}
            <span className="font-semibold">
              {callType === 'video' ? 'Video Call' : 'Voice Call'}
            </span>
          </div>
          <div className="flex items-center gap-1 text-sm text-gray-300">
            <Users className="w-4 h-4" />
            {participants.length} participant(s)
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="text-sm text-gray-300">
            {callStartTime ? formatDuration(callDuration) : new Date().toLocaleTimeString()}
          </div>
        </div>
      </div>

      {/* Video/Voice Content */}
      <div className="flex-1 relative">
        {callType === 'video' ? (
          <StreamTheme className="h-full">
            <SpeakerLayout />
          </StreamTheme>
        ) : (
          // Voice call UI
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 mb-8">
                {participants.map((participant) => (
                  <div key={participant.sessionId} className="flex flex-col items-center">
                    <div className="w-24 h-24 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center mb-3 ring-4 ring-white/20">
                      <img
                        src={participant.image || `https://ui-avatars.com/api/?name=${encodeURIComponent(participant.name)}&background=random&color=fff`}
                        alt={participant.name}
                        className="w-20 h-20 rounded-full object-cover"
                      />
                    </div>
                    <h3 className="font-semibold text-lg">{participant.name}</h3>
                    <div className="flex items-center gap-2 mt-1">
                      {participant.audioEnabled ? (
                        <Mic className="w-4 h-4 text-green-400" />
                      ) : (
                        <MicOff className="w-4 h-4 text-red-400" />
                      )}
                      <span className="text-sm text-gray-300">
                        {participant.audioEnabled ? 'Speaking' : 'Muted'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="text-gray-300">
                <h2 className="text-2xl font-bold mb-2">Voice Call Active</h2>
                <p>You're in a voice call with {participants.length - 1} other(s)</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Call Controls */}
      <div className="p-6 bg-gray-800/50 backdrop-blur-sm">
        <div className="flex items-center justify-center gap-4">
          {/* Audio Toggle */}
          <button
            onClick={toggleAudio}
            className={`btn btn-circle btn-lg ${isAudioEnabled
              ? 'btn-ghost hover:btn-error'
              : 'btn-error'
              }`}
            title={isAudioEnabled ? 'Mute' : 'Unmute'}
          >
            {isAudioEnabled ? (
              <Mic className="w-6 h-6" />
            ) : (
              <MicOff className="w-6 h-6" />
            )}
          </button>

          {/* Video Toggle (only for video calls) */}
          {callType === 'video' && (
            <button
              onClick={toggleVideo}
              className={`btn btn-circle btn-lg ${isVideoEnabled
                ? 'btn-ghost hover:btn-error'
                : 'btn-error'
                }`}
              title={isVideoEnabled ? 'Turn off camera' : 'Turn on camera'}
            >
              {isVideoEnabled ? (
                <Video className="w-6 h-6" />
              ) : (
                <VideoOff className="w-6 h-6" />
              )}
            </button>
          )}

          {/* Screen Share (only for video calls) */}
          {callType === 'video' && (
            <button
              onClick={toggleScreenShare}
              className={`btn btn-circle btn-lg ${isScreenSharing
                ? 'btn-primary'
                : 'btn-ghost hover:btn-primary'
                }`}
              title={isScreenSharing ? 'Stop sharing' : 'Share screen'}
            >
              <Monitor className="w-6 h-6" />
            </button>
          )}

          {/* Settings */}
          <button
            className="btn btn-circle btn-lg btn-ghost hover:btn-info"
            title="Settings"
          >
            <Settings className="w-6 h-6" />
          </button>

          {/* End Call */}
          <button
            onClick={endCall}
            className="btn btn-circle btn-lg btn-error hover:btn-error-focus"
            title="End call"
          >
            <PhoneOff className="w-6 h-6" />
          </button>
        </div>

        {/* Call Info */}
        <div className="text-center mt-4 text-sm text-gray-400">
          Call duration: {formatDuration(callDuration)}
          <span className="ml-2">•</span>
          <span className="ml-2">{participants.length} participants</span>
        </div>
      </div>
    </div>
  );
};

export default CallPage