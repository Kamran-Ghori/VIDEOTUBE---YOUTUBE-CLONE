import { Video } from "../models/video.model.js";
import mongoose from "mongoose";
import async_handler from "../utilis/async_handler.js";
import { User } from "../models/user.model.js";
import { upload_image,delete_image, extract_id } from "../utilis/cloudinary.js";
import ApiError from "../utilis/api_error.js";
import ApiResponse from "../utilis/api_response.js";

const publish_video=async_handler(async(req,res)=>{
    
    const {user_id}=req?.user?._id;
    const {title,description,isPublished}=req.body;
    if (!title?.trim() || !description?.trim()) {
        throw new ApiError(404,"Both title and description are required");
    }

    const video=req.files.video_file?.[0]?.path;
    if(!video){
          throw new ApiError(404,"video not found");   
    }
    const thumbnail=req.files.thumbnail?.[0]?.path;

    if(!thumbnail){
          throw new ApiError(404,"thumbnail not found");   
    }

    const upload_video=await upload_image(video);
     if(!upload_video){
        throw new ApiError(404,"CLOUDINARY VIDEO UPLOAD FAILED");
    }

    const upload_thumbnail=await upload_image(thumbnail);

     if(!upload_thumbnail){
        await delete_image(upload_video.public_id);
        throw new ApiError(404,"CLOUDINARY VIDEO UPLOAD FAILED");
    }


  const video_document=  await Video.create({
        video_file:upload_video?.url,
        thumbnail:upload_thumbnail?.url,
        title:title,
        description:description,
        isPublished:isPublished,
        owner:req.user?._id,
        duration:upload_video?.duration
    })

    res.status(200).json(new ApiResponse(200,video_document,`video uploaded successfully`));
})

const get_video_by_id = async_handler(async(req,res)=>{
    const {video_id}=req.params;

    if(video_id?.trim() === ""){
        throw new ApiError(404,`Enter the video id`);
        }

    const video=await Video.aggregate([
        {
            $match:{
                _id:new mongoose.Types.ObjectId(video_id)
            }
        },
    ])

    if(!video?.length == 0){
        throw new ApiError(404,`video not found`);
    }
   

    res.status(200).json(new ApiResponse(200,video[0],`Video Fetched Successfully`));
})

const update_video_details = async_handler(async(req,res)=>{
    

    const {video_id}=req.params;
    if(!video_id?.trim()){
         throw new ApiError(404,`Enter the video id`);
    }

    

    const {title,description,isPublished}=req.body;
    if (!title?.trim() || !description?.trim()) {
        throw new ApiError(404,"Both title and description are required");
    }

    const updated_video=await Video.findOneAndUpdate(
        {_id:new mongoose.Types.ObjectId(video_id),
            owner:new mongoose.Types.ObjectId(req.user?._id)

        },

        {
            $set: {  
                title:title,
                description:description,
                isPublished:isPublished,
            }
            
        },
        {
            new :true,
            runValidators:true

        }
    );

res.status(200).json(new ApiResponse(100,updated_video,`video updated successfully`));
})

const update_thumbnail=async_handler(async(req,res)=>{
    
    const {video_id}=req.params;

    if(!video_id?.trim()){
         throw new ApiError(404,`Enter the video id`);
    }

    if(!req.file){
        throw new ApiError(404,`Thumbnail is required`);
    }
    
    const video=await Video.findOne(
        {
            _id:new mongoose.Types.ObjectId(video_id),
            owner:new mongoose.Types.ObjectId(req.user?._id)
        }
    )
    if(!video){
        throw new ApiError(404,`No video found`);
    }
    
    const upload_thumbnail=await upload_image(req.file?.path);

    if(!upload_thumbnail){
        throw new ApiError(404,`Cloudinary upload fail`);
    }

    const path=await extract_id(video?.thumbnail);

    const delete_thumbnail=await delete_image(path);
    
     if( delete_thumbnail.result!=='ok'){
        throw new ApiError(500,`Cloudinary deletion failed`);
     }
     
     video.thumbnail=upload_thumbnail.url;
     
    await video.save({validateBeforeSave:false});

    res.status(200).json(new ApiResponse(200,video,`Video thumbnail changed successfully`));


    
})

const deleteVideo = async_handler(async (req, res) => {
    const { video_id } = req.params;
     if(!video_id?.trim()){
         throw new ApiError(404,`Enter the video id`);
    }

    const video=await Video.findOne({
        _id:new mongoose.Types.ObjectId(video_id),
        owner:new mongoose.Types.ObjectId(req.user?._id)
    });

    if(!video){
        throw new ApiError(404,`No video found`);
    }

    const video_public=await extract_id(video?.video_file);
    const thumbnail_public=await extract_id(video?.thumbnail);


     const delete_video=await delete_image(video_public,"video");
     const delete_thumbnail=await delete_image(thumbnail_public);


     if(delete_video.result !=='ok' || delete_thumbnail.result!=='ok'){
        throw new ApiError(500,`Cloudinary deletion failed`);
     }

     const response=await Video.deleteOne({ _id: video_id });

    if(!response){
        throw new ApiError(404,`No video found`);
    }
        res.status(200).json(new ApiResponse(200,{response},`Video Deleted Successfully`));

})

const encode_cursor = (object) => {
    if (!object) return null;
    return Buffer.from(JSON.stringify(object), "utf8").toString("base64");
};

const decode_cursor = (cursor) => {
    if (!cursor) return null;
    try {
        return JSON.parse(Buffer.from(cursor, "base64").toString("utf8"));
    } catch (error) {
        throw new ApiError(400, "Invalid cursor");
    }
};

const getvideos = async_handler(async (req, res) => {
    const sortBy = req.query.sortBy || "recent";
    const requestedLimit = parseInt(req.query.limit, 10) || 10;
    const limit = Math.min(Math.max(requestedLimit, 1), 50);
    const receivedCursor = req.query.cursor;
    let cursor = null;

    if (receivedCursor) {
        cursor = decode_cursor(receivedCursor);
        console.log("Decoded cursor:", cursor);
        

        if (cursor.hasPage === false) {
            return res.status(200).json(
                new ApiResponse(
                    200,
                    { videos: [], cursor: receivedCursor, hasPage: false },
                    "No more videos available"
                )
            );
        }
    }

    let query = {};
    let sort = {};

    switch (sortBy) {
        case "recent": {
            sort = { createdAt: -1, _id: -1 };
            if (cursor && cursor.createdAt !== undefined && cursor._id !== undefined) {
                query = {
                    $or: [
                        { createdAt: { $lt: new Date(cursor.createdAt) } },
                        { createdAt: new Date(cursor.createdAt), _id: { $lt: cursor._id } }
                    ]
                };
            }
            break;
        }
        case "oldest": {
            sort = { createdAt: 1, _id: 1 };
            if (cursor && cursor.createdAt !== undefined && cursor._id !== undefined) {
                query = {
                    $or: [
                        { createdAt: { $gt: new Date(cursor.createdAt) } },
                        { createdAt: new Date(cursor.createdAt), _id: { $gt: cursor._id } }
                    ]
                };
            }
            break;
        }
        case "most_liked": {
            sort = { likes: -1, _id: -1 };
            if (cursor && cursor.likes !== undefined && cursor._id !== undefined) {
                query = {
                    $or: [
                        { likes: { $lt: cursor.likes } },
                        { likes: cursor.likes, _id: { $lt: cursor._id } }
                    ]
                };
            }
            break;
        }
        case "most_viewed": {
            sort = { views: -1, _id: -1 };
            if (cursor && cursor.views !== undefined && cursor._id !== undefined) {
                query = {
                    $or: [
                        { views: { $lt: cursor.views } },
                        { views: cursor.views, _id: { $lt: cursor._id } }
                    ]
                };
            }
            break;
        }
        default: {
            throw new ApiError(400, "Invalid sortBy option");
        }
    }

    const videos = await Video.find({ ...query, isPublished: true })
        .sort(sort)
        .limit(limit + 1)
        .lean();

    const hasPage = videos.length > limit;

    if (hasPage) {
        videos.pop();
    }

    if (videos.length === 0) {
        return res.status(200).json(
            new ApiResponse(
                200,
                { videos: [], cursor: null, hasPage: false },
                "No videos available"
            )
        );
    }

    const lastVideo = videos[videos.length - 1];
    let nextCursorObject = { hasPage };

    switch (sortBy) {
        case "recent":
        case "oldest":
            nextCursorObject.createdAt = lastVideo.createdAt;
            nextCursorObject._id = lastVideo._id;
            break;
        case "most_liked":
            nextCursorObject.likes = lastVideo.likes;
            nextCursorObject._id = lastVideo._id;
            break;
        case "most_viewed":
            nextCursorObject.views = lastVideo.views;
            nextCursorObject._id = lastVideo._id;
            break;
    }

    const encodedNextCursor = encode_cursor(nextCursorObject);

    return res.status(200).json(
        new ApiResponse(
            200,
            { videos, cursor: encodedNextCursor, hasPage },
            "Videos sent successfully"
        )
    );
});

const increment_views=async_handler(async(req,res)=>{
    const {video_id}=req.params;
    if(video_id?.trim() === ""){
        throw new ApiError(404,`Enter video ID`)
    }
    const response=await Video.findByIdAndUpdate(video_id,
        {
            $inc:{
                views:1
            }
        },
        {
            new:true,
            runvalidator:true
        }
    )
    if(!response){
             throw new ApiError(404,`Fail to increment the views`);
    }

    
    res.status(200).json(new ApiResponse(200,response,`Views updated Successfully`));

})

const increment_likes=async_handler(async(req,res)=>{
     const {video_id}=req.params;
    if(video_id?.trim() === ""){
        throw new ApiError(404,`Enter video ID`)
    }
    const response=await Video.findByIdAndUpdate(video_id,
        {
            $inc:{
                likes:1
            }
        },
        {
            new:true,
            runvalidator:true
        }
    )
    if(!response){
             throw new ApiError(404,`Fail to increment the likes`);
    }

    
    res.status(200).json(new ApiResponse(200,response,`likes updated Successfully`));


})


const decrement_likes=async_handler(async(req,res)=>{
     const {video_id}=req.params;
    if(video_id?.trim() === ""){
        throw new ApiError(404,`Enter video ID`)
    }
    const response=await Video.findByIdAndUpdate(video_id,
        {
            $inc:{
                likes:-1
            }
        },
        {
            new:true,
            runvalidator:true
        }
    )
    if(!response){
             throw new ApiError(404,`Fail to decrement the likes`);
    }

    
    res.status(200).json(new ApiResponse(200,response,`likes updated Successfully`));


})




export {publish_video,get_video_by_id,update_video_details,deleteVideo,update_thumbnail,getvideos,increment_views,increment_likes,decrement_likes};