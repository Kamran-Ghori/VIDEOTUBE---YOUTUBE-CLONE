import mongoose from "mongoose";
import {Router} from "express";
import { add_video_to_playlist, create_playlist, delete_playlist, get_playlist_byid, get_user_playlist, remove_video_to_playlist, update_playlist } from "../controllers/playlist.controllers.js";
import verify from "../middlewares/verifyjwt.middleware.js";

const router=Router();

router.route("/create_playlist").post(verify,create_playlist);
router.route("/get_playlists/:user_id").get(get_user_playlist);
router.route("/get_playlist_by_id/:playlist_id").get(get_playlist_byid);
router.route("/add_playlist/:playlist_id/:video_id").post(verify,add_video_to_playlist);
router.route("/remove_playlist/:playlist_id/:video_id").post(verify,remove_video_to_playlist);
router.route("/delete_playlist/:playlist_id").post(verify,delete_playlist);
router.route("/update_playlist/:playlist_id").post(verify,update_playlist);



export default router;
