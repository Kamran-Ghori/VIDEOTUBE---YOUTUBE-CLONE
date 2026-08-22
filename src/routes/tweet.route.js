import mongoose from "mongoose";
import {Router} from "express";
import verify from "../middlewares/verifyjwt.middleware.js";
import { createTweet, delete_tweet, get_user_tweet, update_tweet,get_number_likes } from "../controllers/tweet.controllers.js";

const router=Router();

router.route("/get_tweets").get(verify,get_user_tweet);
router.route("/update_tweet/:tweet_id").post(verify,update_tweet);
router.route("/delete_tweet/:tweet_id").post(verify,delete_tweet);
router.route("/create_tweet").post(verify,createTweet);
router.route("/get_likes/:tweet_id").get(get_number_likes);

export default router;
