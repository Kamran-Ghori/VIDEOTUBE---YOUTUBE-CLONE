import { Router } from "express";
import {upload} from "../middlewares/multer.middleware.js"
import verify from "../middlewares/verifyjwt.middleware.js";
import {  deleteVideo, get_number_likes, get_video_by_id, getvideos,  increment_views, publish_video, update_thumbnail, update_video_details } from "../controllers/video.controllers.js";

const router=Router();
router.route("/upload_video").post(verify,upload.fields([{name:"video_file", maxCount:1},{name:"thumbnail",maxCount:1}]),publish_video);
router.route("/get_video_byId/:video_id").get(get_video_by_id);
router.route("/edit_video_details/:video_id").post(verify,update_video_details);
router.route("/edit_video_thumb/:video_id").post(verify,upload.single('thumbnail'),update_thumbnail)
router.route("/delete_video/:video_id").post(verify,deleteVideo);
router.route("/getvideo").get(getvideos);
router.route("/get_likes/:video_id").get(get_number_likes);


export default router;