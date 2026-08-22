import async_handler from "../utilis/async_handler.js";
import { User } from "../models/user.model.js";
import ApiError from "../utilis/api_error.js";
import mongoose from "mongoose";
import ApiResponse from "../utilis/api_response.js";


const getchannelstats=async_handler(async(req,res)=>{
    const {channel_id} = req.params;
    if(!channel_id || !channel_id.trim()){
        throw new ApiError(404,`Enter a channel id`);
    }
    const stats=await User.aggregate([
        {
            $match:{
                _id:new mongoose.Types.ObjectId(channel_id)
            }
        },
        {
           $lookup:{
            from:"videos",
            localField:"_id",
            foreignField:"owner",
            as:"user_videos",
           }    
        },
        {
        $lookup: {
            from: "subscriptions",
            localField: "_id",
            foreignField: "channel",
            as: "subscriptions"
        }
    },
        {
            $addFields:{
                "All_Likes_Count":{$sum:"$user_videos.likes"},
                "All_Views_Count":{$sum:"$user_videos.views"},
                "All_Videos_Count":{$size:"$user_videos"},
                "Subscribers_Count":{$size:"$subscriptions"}
            }
        },
        {
            $project:{
                password:0,
                refresh_tokens:0,
                subscriptions:0,
                user_videos:0
            }
        }
        
    ])

    if(!stats){
        throw new ApiError(404,`State Failed To Fetched`);
    }
    res.status(200).json(new ApiResponse(200,stats[0],`S`));
})

const getChannelVideo=async_handler(async(req,res)=>{
      const {channel_id} = req.params;
    if(!channel_id || !channel_id.trim()){
        throw new ApiError(404,`Enter a channel id`);
    }
    
    const {sortBy="recent" }=req.query;
    
    let sort={};


    switch(sortBy){
        case "recent":{
            sort={"createdAt":-1};
        break;
    }
    case "oldest":{
            sort={"createdAt":1};
        break;
    }
    case "most_liked":{
            sort={"likes":-1};
        break;
    }
    case "most_viewed":{
            sort={"views":-1};
        break;
    }
    default:{
        throw new ApiError(404,`Enter valid filter`);}
    }

    const channel_video=await User.aggregate([
        {
            $match:{
                _id:new mongoose.Types.ObjectId(channel_id)
            }
        },
        {
            $lookup:{
                from:"videos",
                localField:"_id",
                foreignField:"owner",
                as:"videos_",
                pipeline:[
                    {
                        $sort:sort
                    }
                ]
            }
        }
    ])
res.status(200).json(new ApiResponse(200,{channel_video},`Videos Fetched Successfull`));
})

export {getchannelstats,getChannelVideo};