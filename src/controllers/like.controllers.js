import { Like } from "../models/likes.model.js";
import ApiError from '../utilis/api_error.js';
import async_handler from '../utilis/async_handler.js'
import ApiResponse from '../utilis/api_response.js'
import mongoose from 'mongoose';
import { Video } from "../models/video.model.js";
import { Comment } from "../models/comment.model.js";

import { Tweet } from "../models/tweets.model.js";
import { require_authenticated_user, require_object_id } from "../utilis/validation.js";


const toggle_video_likes=async_handler(async(req,res)=>{
    const {video_id}=req.params;
    require_object_id(video_id, "video ID");
    require_authenticated_user(req);
    const session=await mongoose.startSession();
    try {

        await session.startTransaction();
    const existingLike = await Like.findOne({
    likedby: req.user?._id,
    video: video_id
}).session(session);

if(existingLike){
    const delete_like=await Like.findByIdAndDelete(existingLike?._id).session(session);
    if(!delete_like){
        throw new ApiError(404,`Failed to remove Like`);
    }
    const update_like=await Video.findByIdAndUpdate(video_id,
        {
            $inc:{
                likes:-1
            }
        },
        {
            new:true,
        }
    ).session(session);

    if(!update_like){
        throw new ApiError(404,`Video not found`);
    }

            await session.commitTransaction();
    res.status(200).json(new ApiResponse(200,{liked: false,likes: update_like.likes},"Video unliked successfully"));
}else{
    const create_like=await Like({
    likedby: req.user?._id,
    video: video_id
    });

     await create_like.save({
            session
        });


    if(!create_like){
        throw new ApiError(404,`Failed to Create Like`);
    }
 const update_like=await Video.findByIdAndUpdate(video_id,
        {
            $inc:{
                likes:1
            }
        },
        {
            new:true,
        }
    ).session(session);

    if(!update_like){
        throw new ApiError(404,`Video not found`);
    }
    
await session.commitTransaction();
    res.status(200).json(new ApiResponse(200,{liked: true,likes: update_like.likes},"Video Liked successfully"));

}


    } catch (error) {
        if (session.inTransaction()) await session.abortTransaction();
        throw error;
    }finally{
        await session.endSession();
    }


})

const toggle_comment_likes=async_handler(async(req,res)=>{
    const {comment_id}=req.params;
    
    require_object_id(comment_id, "comment ID");
    require_authenticated_user(req);
    const session=await mongoose.startSession();
    try {
        await session.startTransaction();
    const existingLike = await Like.findOne({
    likedby: req.user?._id,
    comment:comment_id
}).session(session);

if(existingLike){
    const delete_like=await Like.findByIdAndDelete(existingLike?._id).session(session);
    if(!delete_like){
        throw new ApiError(404,`Failed to remove Like`);
    }
    const update_like=await Comment.findByIdAndUpdate(comment_id,
        {
            $inc:{
                likes:-1
            }
        },
        {
            new:true,
        }
    ).session(session);

    if(!update_like){
        throw new ApiError(404,`Comment not found`);
    }

            await session.commitTransaction();
    res.status(200).json(new ApiResponse(200,{liked: false,likes: update_like.likes},"Comment unliked successfully"));
}else{

    const create_like = new Like({
    likedby: req.user._id,
    comment:comment_id
});

await create_like.save({
    session
});

    if(!create_like){
        throw new ApiError(404,`Failed to Create Like`);
    }
 const update_like=await Comment.findByIdAndUpdate(comment_id,
        {
            $inc:{
                likes:1
            }
        },
        {
            new:true,
        }
    ).session(session);

    if(!update_like){
        throw new ApiError(404,`Comment not found`);
    }
    
await session.commitTransaction();
    res.status(200).json(new ApiResponse(200,{liked: true,likes: update_like.likes},"Comment Liked successfully"));

}
    } catch (error) {
        if (session.inTransaction()) await session.abortTransaction();
        throw error;
    }finally{
        await session.endSession();
    }

}
)

const toggle_tweet_likes=async_handler(async(req,res)=>{
    const {tweet_id}=req.params;
    
    require_object_id(tweet_id, "tweet ID");
    require_authenticated_user(req);
    const session=await mongoose.startSession();
    try {
        await session.startTransaction();
    const existingLike = await Like.findOne({
    likedby: req.user?._id,
    tweet:tweet_id
}).session(session);


if(existingLike){
    const delete_like=await Like.findByIdAndDelete(existingLike?._id).session(session);
    if(!delete_like){
        throw new ApiError(404,`Failed to remove Like`);
    }
    const update_like=await Tweet.findByIdAndUpdate(tweet_id,
        {
            $inc:{
                likes:-1
            }
        },
        {
            new:true,
        }
    ).session(session);

    if(!update_like){
        throw new ApiError(404,`Tweet not found`);
    }

            await session.commitTransaction();
    res.status(200).json(new ApiResponse(200,{liked: false,likes: update_like.likes},"Tweet unliked successfully"));
}else{

    const create_like = new Like({
    likedby: req.user._id,
    tweet:tweet_id
});

await create_like.save({
    session
});

    if(!create_like){
        throw new ApiError(404,`Failed to Create Like`);
    }
 const update_like=await Tweet.findByIdAndUpdate(tweet_id,
        {
            $inc:{
                likes:1
            }
        },
        {
            new:true,
        }
    ).session(session);

    if(!update_like){
        throw new ApiError(404,`Tweet not found`);
    }
    
await session.commitTransaction();
    res.status(200).json(new ApiResponse(200,{liked: true,likes: update_like.likes},"tweet Liked successfully"));

}
    } catch (error) {
        if (session.inTransaction()) await session.abortTransaction();
        throw error;
    }finally{
        await session.endSession();
    }

}
)

const video_likes_by_user=async_handler(async(req,res)=>{
    require_authenticated_user(req);
    const videos=await Like.aggregate([
        {
            $match:{
                likedby:req.user?._id,  
                video:{
                    $exists:true,
                }
            }

        },
       
        { 
           $lookup:{
                from:"videos",
                localField:"video",
                foreignField:"_id",
                as:"video", 
                pipeline:[
                    {
                        $lookup:{
                            from:"users",
                            localField:"owner",
                            foreignField:"_id",
                            as:"auther_details",
                            pipeline:[
                            {
                            $project:{
                                avatar:1,
                                username:1,
                                fullname:1
                            }
                        }
                    ]
                        },
                    },
                    {
                        $addFields:{
                            auther_details:{
                                $first:"$auther_details"
                            }
                        }
                    }
                    
                ]
            }
             }
    ])

if(!videos){
    throw new ApiError(404,`Cannot get the video like by the user`);
}

res.status(200).json(new ApiResponse(200,videos,`Videos Fetched Successfully`));

})

export {toggle_video_likes,toggle_comment_likes,toggle_tweet_likes,video_likes_by_user}
