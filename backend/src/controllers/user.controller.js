import User from '../models/User.js';
import FriendRequest from '../models/friendRequest.js';
import { broadcastToUser } from './callController.js';
import { upsertStreamUser } from '../lib/stream.js';

export async function getRecommendedFriends(req, res) {
    try {
        const currentUserId = req.user._id;
        const currentUser = req.user;

        const pendingRequests = await FriendRequest.find({
            $or: [
                { from: currentUserId, status: 'pending' },
                { to: currentUserId, status: 'pending' },
            ],
        });

        const pendingUserIds = pendingRequests.map(req =>
            req.from.toString() === currentUserId.toString() ? req.to : req.from
        );

        const recommendedUsers = await User.find({
            $and: [
                { _id: { $ne: currentUserId } },
                { _id: { $nin: currentUser.friends } },
                { _id: { $nin: pendingUserIds } },
            ],
        }).select('-password').limit(50);

        return res.status(200).json({ success: true, data: recommendedUsers });
    } catch (error) {
        console.error('Error fetching recommended friends:', error.message);
        return res.status(500).json({ success: false, message: 'Internal server error' });
    }
}

export async function getMyFriends(req, res) {
    try {
        const userId = req.user._id ?? req.user.id;
        if (!userId) {
            return res.status(401).json({ success: false, message: 'Unauthorized' });
        }

        const user = await User.findById(userId).populate({
            path: 'friends',
            select: '_id fullName profilePic bio isOnline lastSeen',
        });

        const friends = Array.isArray(user?.friends) ? user.friends : [];
        return res.status(200).json({ success: true, friends });
    } catch (error) {
        console.error('getMyFriends error:', error);
        return res.status(500).json({ success: false, message: 'Internal server error' });
    }
}

export async function updateProfile(req, res) {
    try {
        const userId = req.user._id;
        const { bio, location, nativeLanguage, learningLanguage } = req.body;

        // Build the update object — only fields that were sent
        const update = {};
        if (bio             !== undefined) update.bio             = bio;
        if (location        !== undefined) update.location        = location;
        if (nativeLanguage  !== undefined) update.nativeLanguage  = nativeLanguage;
        if (learningLanguage !== undefined) update.learningLanguage = learningLanguage;

        const updatedUser = await User.findByIdAndUpdate(
            userId,
            { $set: update },
            { new: true, runValidators: true }
        ).select('-password');

        if (!updatedUser) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        // Keep Stream in sync
        try {
            await upsertStreamUser({
                id: updatedUser._id.toString(),
                name: updatedUser.fullName,
                image: updatedUser.profilePic || '',
            });
        } catch (err) {
            console.warn('Stream upsert failed on profile update:', err);
        }

        return res.status(200).json({ success: true, user: updatedUser });
    } catch (error) {
        console.error('updateProfile error:', error);
        return res.status(500).json({ success: false, message: 'Internal server error' });
    }
}

export async function sendFriendRequest(req, res) {
    try {
        const myId = req.user._id;
        const { id: recipientId } = req.params;

        if (myId.toString() === recipientId.toString()) {
            return res.status(400).json({ success: false, message: "You cannot send a friend request to yourself." });
        }

        const recipient = await User.findById(recipientId);
        if (!recipient) {
            return res.status(404).json({ success: false, message: "Recipient not found." });
        }

        const existingRequest = await FriendRequest.findOne({
            $or: [
                { from: myId, to: recipientId },
                { from: recipientId, to: myId },
            ],
            status: 'pending',
        });

        if (existingRequest) {
            return res.status(400).json({ success: false, message: "Friend request already exists." });
        }

        const friendRequest = await FriendRequest.create({
            from: myId,
            to: recipientId,
            status: 'pending',
        });

        const populatedRequest = await FriendRequest.findById(friendRequest._id)
            .populate('from', 'fullName profilePic bio nativeLanguage learningLanguage');

        broadcastToUser(recipientId.toString(), {
            type: 'friend_request',
            data: populatedRequest,
        });

        return res.status(201).json({ success: true, message: "Friend request sent successfully.", data: friendRequest });
    } catch (error) {
        console.error('Error sending friend request:', error);
        return res.status(500).json({ success: false, message: 'Internal server error' });
    }
}

export async function acceptFriendRequest(req, res) {
    try {
        const { id: requestId } = req.params;
        const friendRequest = await FriendRequest.findById(requestId);

        if (!friendRequest) {
            return res.status(404).json({ success: false, message: 'Friend request not found.' });
        }
        if (friendRequest.to.toString() !== req.user._id.toString()) {
            return res.status(403).json({ success: false, message: 'Not authorized to accept this request.' });
        }
        if (friendRequest.status === 'accepted') {
            return res.status(200).json({ success: true, message: 'Already accepted.' });
        }

        friendRequest.status = 'accepted';
        await friendRequest.save();

        await User.findByIdAndUpdate(friendRequest.from, { $addToSet: { friends: friendRequest.to } });
        await User.findByIdAndUpdate(friendRequest.to,   { $addToSet: { friends: friendRequest.from } });

        const populatedRequest = await FriendRequest.findById(requestId)
            .populate('from to', 'fullName profilePic bio nativeLanguage learningLanguage');

        broadcastToUser(friendRequest.from.toString(), {
            type: 'friend_request_accepted',
            data: populatedRequest,
        });

        return res.status(200).json({ success: true, message: 'Friend request accepted.' });
    } catch (error) {
        console.error('acceptFriendRequest error:', error);
        return res.status(500).json({ success: false, message: 'Internal server error' });
    }
}

export async function getFriendRequests(req, res) {
    try {
        const userId = req.user._id ?? req.user.id;
        if (!userId) {
            return res.status(401).json({ success: false, message: 'Unauthorized' });
        }

        const incomingRequests = await FriendRequest.find({
            to: userId,
            status: 'pending',
        }).populate('from', 'fullName profilePic bio nativeLanguage learningLanguage');

        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

        const recentlyAcceptedRequests = await FriendRequest.find({
            status: 'accepted',
            to: userId,
            updatedAt: { $gte: sevenDaysAgo },
        }).populate('from', 'fullName profilePic bio nativeLanguage learningLanguage');

        return res.status(200).json({ success: true, incomingRequests, acceptedRequests: recentlyAcceptedRequests });
    } catch (error) {
        console.error('getFriendRequests error:', error);
        return res.status(500).json({ success: false, message: 'Internal server error' });
    }
}

export async function rejectFriendRequest(req, res) {
    try {
        const { id: requestId } = req.params;
        const friendRequest = await FriendRequest.findById(requestId);

        if (!friendRequest) {
            return res.status(404).json({ success: false, message: 'Friend request not found.' });
        }
        if (friendRequest.to.toString() !== req.user._id.toString()) {
            return res.status(403).json({ success: false, message: 'Not authorized to reject this request.' });
        }
        if (friendRequest.status !== 'pending') {
            return res.status(400).json({ success: false, message: 'Friend request is not pending.' });
        }

        friendRequest.status = 'rejected';
        await friendRequest.save();

        return res.status(200).json({ success: true, message: 'Friend request rejected.' });
    } catch (error) {
        console.error('rejectFriendRequest error:', error);
        return res.status(500).json({ success: false, message: 'Internal server error' });
    }
}

export async function cancelFriendRequest(req, res) {
    try {
        const { id: requestId } = req.params;
        const friendRequest = await FriendRequest.findById(requestId);

        if (!friendRequest) {
            return res.status(404).json({ success: false, message: 'Friend request not found.' });
        }
        if (friendRequest.from.toString() !== req.user._id.toString()) {
            return res.status(403).json({ success: false, message: 'Not authorized to cancel this request.' });
        }
        if (friendRequest.status !== 'pending') {
            return res.status(400).json({ success: false, message: 'Friend request is not pending.' });
        }

        await FriendRequest.findByIdAndDelete(requestId);
        return res.status(200).json({ success: true, message: 'Friend request cancelled.' });
    } catch (error) {
        console.error('cancelFriendRequest error:', error);
        return res.status(500).json({ success: false, message: 'Internal server error' });
    }
}

export async function getOutgoingFriendRequests(req, res) {
    try {
        const userId = req.user._id ?? req.user.id;
        if (!userId) {
            return res.status(401).json({ success: false, message: 'Unauthorized' });
        }

        const outgoingRequests = await FriendRequest.find({
            from: userId,
            status: 'pending',
        }).populate('to', 'fullName profilePic bio');

        return res.status(200).json({ success: true, outgoingRequests });
    } catch (error) {
        console.error('getOutgoingFriendRequests error:', error);
        return res.status(500).json({ success: false, message: 'Internal server error' });
    }
}

export async function removeFriend(req, res) {
    try {
        const userId   = req.user._id;
        const { id: friendId } = req.params;

        await User.findByIdAndUpdate(userId,   { $pull: { friends: friendId } });
        await User.findByIdAndUpdate(friendId, { $pull: { friends: userId } });

        // Also clean up any accepted friend request between them
        await FriendRequest.deleteMany({
            $or: [
                { from: userId,   to: friendId },
                { from: friendId, to: userId },
            ],
        });

        return res.status(200).json({ success: true, message: 'Friend removed successfully.' });
    } catch (error) {
        console.error('removeFriend error:', error);
        return res.status(500).json({ success: false, message: 'Internal server error' });
    }
}
