import { Router } from "express"; 
import { getSubscribedChannels, getUserChannelSubscribers, toggleSubscription } from "../controllers/subscription.controllers.js";
import verify from "../middlewares/verifyjwt.middleware.js";

const router=Router();
router.route("/get_subscriber/:channel_id").get(getUserChannelSubscribers);
router.route("/get_subscribed_channels").get(verify,getSubscribedChannels);
router.route("/toggle_subscription/:channel_id").post(verify,toggleSubscription);
export default router;