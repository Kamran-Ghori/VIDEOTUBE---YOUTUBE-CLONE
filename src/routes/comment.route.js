import mongoose from "mongoose";
import {Router} from "express";
import { add_comment, delete_comment, get_number_likes, get_videos_comment, update_comment } from "../controllers/comment.controllers.js";
import verify from "../middlewares/verifyjwt.middleware.js";
const router=Router();


router.route("/get_comments/:video_id").get(get_videos_comment);
router.route("/add_comment/:video_id").post(verify,add_comment);
router.route("/update_comment/:comment_id").post(verify,update_comment);
router.route("/delete_comment/:comment_id").post(verify,delete_comment);
router.route("/get_likes/:comment_id").get(get_number_likes );
export default router;