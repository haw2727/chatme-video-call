import express from 'express';
import { protectRoute } from '../middleware/auth.middleware.js';
import {
    getRecommendedFriends,
    getMyFriends,
    sendFriendRequest,
    acceptFriendRequest,
    rejectFriendRequest,
    cancelFriendRequest,
    getOutgoingFriendRequests,
    getFriendRequests,
    updateProfile,
    removeFriend,
} from '../controllers/user.controller.js';

const router = express.Router();

router.get('/friends',                      protectRoute, getMyFriends);
router.get('/recommended',                  protectRoute, getRecommendedFriends);
router.put('/profile',                      protectRoute, updateProfile);
router.delete('/friends/:id',               protectRoute, removeFriend);
router.post('/friends-request/:id',         protectRoute, sendFriendRequest);
router.put('/friends-request/:id/accept',   protectRoute, acceptFriendRequest);
router.put('/friends-request/:id/reject',   protectRoute, rejectFriendRequest);
router.delete('/friends-request/:id/cancel',protectRoute, cancelFriendRequest);
router.get('/outgoing-friends-requests',    protectRoute, getOutgoingFriendRequests);
router.get('/friends-requests',             protectRoute, getFriendRequests);

export default router;
