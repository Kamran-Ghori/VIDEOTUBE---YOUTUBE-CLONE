import { Router } from "express";
import {upload} from "../middlewares/multer.middleware.js"
import verify from "../middlewares/verifyjwt.middleware.js";
import { decrement_likes, deleteVideo, get_video_by_id, getvideos, increment_likes, increment_views, publish_video, update_thumbnail, update_video_details } from "../controllers/video.controllers.js";

const router=Router();
router.route("/upload_video").post(verify,upload.fields([{name:"video_file", maxCount:1},{name:"thumbnail",maxCount:1}]),publish_video);
router.route("/get_video_byId/:video_id").get(get_video_by_id);
router.route("/edit_video_details/:video_id").post(verify,update_video_details);
router.route("/edit_video_thumb/:video_id").post(verify,upload.single('thumbnail'),update_thumbnail)
router.route("/delete_video/:video_id").post(verify,deleteVideo);
// router.route("/getvideo").get(getvideos);
// router.route("/increment_views/:video_id").post(increment_views);
// router.route("/increment_likes/:video_id").post(increment_likes);
// router.route("/decrement_likes/:video_id").post(decrement_likes);

export default router;