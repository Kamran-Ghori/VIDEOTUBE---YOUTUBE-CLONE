import { Tweet } from "../models/tweets.model.js";
import async_handler from "../utilis/async_handler.js";
import { User } from "../models/user.model.js";
import ApiError from "../utilis/api_error.js";
import ApiResponse from "../utilis/api_response.js";
import mongoose from "mongoose";

const createTweet=async_handler(async(req,res)=>{
    const {content}=req.body;

    if(!content || !content.trim()){
        throw new ApiError(404,`Content is required`);
    }

    const response=await Tweet.create({
        content:content,
        owner:req.user?._id
    })
    if(!response){
        
        throw new ApiError(404,`Tweet Creation Failed`);
    }

    res.status(200).json(new ApiResponse(200,{response},`Tweet Created Successfully`));
})

const get_user_tweet=async_handler(async(req,res)=>{
    
    const tweets=await User.aggregate([
        {
            $match:{
                _id:new mongoose.Types.ObjectId(req.user?._id)
            }
        },
        {
            $lookup:{
                from:"tweets",
                localField:"_id",
                foreignField:"owner",
                as:"Tweets"
            }
        },
        {
            $unset:[
                'password',
                'refresh_tokens'
            ]
        }
    ]);

    if(!tweets){
        throw new ApiError(404,`Tweet Creation Failed`);
    }

    res.status(200).json(new ApiResponse(200,tweets[0].Tweets,`Tweet Fetched Successfully`));
    
})

const update_tweet=async_handler(async(req,res)=>{
    const {tweet_id} = req.params;
     const {content}=req.body;

    if(!content || !content.trim()){
        throw new ApiError(404,`Content is required`);
    }
    
    if(!tweet_id || !tweet_id.trim()){
        throw new ApiError(404,`tweet id is required`);
    }

    const response=await Tweet.findOneAndUpdate(
        {
                _id:new mongoose.Types.ObjectId(tweet_id),
                owner:new mongoose.Types.ObjectId(req.user?._id)
        },
        {
            $set:{
                content:content
            }
        }
        ,{
            new:true
        }
    )

       if(!response){
        throw new ApiError(404,`Tweet Updation Failed`);
    }

    res.status(200).json(new ApiResponse(200,response,`Tweet Updated Successfully`));
    
    
})


const delete_tweet=async_handler(async(req,res)=>{
    const {tweet_id} = req.params;

    if(!tweet_id || !tweet_id.trim()){
        throw new ApiError(404,`tweet id is required`);
    }

    const response=await Tweet.findOneAndDelete(
        {
                _id:new mongoose.Types.ObjectId(tweet_id),
                owner:new mongoose.Types.ObjectId(req.user?._id)
        },
    )

       if(!response){
        throw new ApiError(404,`Tweet Deletion Failed`);
    }

    res.status(200).json(new ApiResponse(200,response,`Tweet Deleted Successfully`));
    
    
})

const get_number_likes = async_handler(async(req,res)=>{
    const {tweet_id} = req.params;
 if(!tweet_id || !tweet_id.trim()){
        throw new ApiError(404,`tweet id is required`);
    }

    const response=await Tweet.findById(tweet_id);
       if(!response){
        throw new ApiError(404,`Tweet Likes Failed To Fetched`);
    }

    res.status(200).json(new ApiResponse(200,response.likes,`Tweet Likes Fetched Successfully`));
    

 })

export {createTweet,get_user_tweet,update_tweet,delete_tweet,get_number_likes};