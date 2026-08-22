import mongoose from "mongoose";
import {Router} from "express";
import verify from "../middlewares/verifyjwt.middleware.js";
import { getchannelstats, getChannelVideo } from "../controllers/dash.controllers.js";

const router=Router();
router.route("/get_stats_channel/:channel_id").get(getchannelstats);
router.route("/get_channel_video/:channel_id").get(getChannelVideo);
export default router;