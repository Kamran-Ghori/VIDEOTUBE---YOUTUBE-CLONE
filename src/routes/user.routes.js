import { Router } from "express";
import {register_user,login_user, logout_user, Refresh_Access_Token, change_password, get_loggedin_user, update_user_profile, update_user_avatar, update_user_profile_image, get_watch_history, get_channel_profile, add_video_to_history} from "../controllers/user.controllers.js";
import {upload} from "../middlewares/multer.middleware.js"
import verify from "../middlewares/verifyjwt.middleware.js";
    const router = Router();
    
    router.route("/register").post(upload.fields([{name:"avatar", maxCount:1   },{name:"cover_image", maxCount:1}]) ,register_user);
    router.route("/login").post(login_user);
    router.route("/logout").post(verify,logout_user);
    router.route("/refresh_token").get(Refresh_Access_Token);
    router.route("/change_password").post(verify,change_password);
    router.route("/get_user").post(verify,get_loggedin_user);
    router.route("/update_user").post(verify,update_user_profile);
    router.route("/update_avatar").post(upload.single("avatar"), verify,update_user_avatar);
    router.route("/update_cover_image").post(upload.single("cover_image"), verify,update_user_profile_image);
    router.route("/get_channel/:username").get( verify,get_channel_profile);
    router.route("/get_history").get(verify,get_watch_history);
    router.route("/add_video_to_history/:video_id").post(verify,add_video_to_history);
 
export default router;