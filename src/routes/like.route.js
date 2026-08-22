import mongoose from "mongoose";
import {Router} from "express";
import verify from "../middlewares/verifyjwt.middleware.js";
import { toggle_comment_likes, toggle_tweet_likes, toggle_video_likes, video_likes_by_user } from "../controllers/like.controllers.js";

const router=Router();
router.route("/toggle_video_like/:video_id").post(verify,toggle_video_likes);
router.route("/toggle_comment_like/:comment_id").post(verify,toggle_comment_likes);
router.route("/toggle_tweet_like/:tweet_id").post(verify,toggle_tweet_likes);
router.route("/get_videos_liked_by_user").get(verify,video_likes_by_user)

export default router;