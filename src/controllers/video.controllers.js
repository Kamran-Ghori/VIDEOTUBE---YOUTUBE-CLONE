import { Video } from "../models/video.model.js";
import mongoose from "mongoose";
import async_handler from "../utilis/async_handler.js";
import { User } from "../models/user.model.js";
import { upload_image,delete_image, extract_id } from "../utilis/cloudinary.js";
import ApiError from "../utilis/api_error.js";
import ApiResponse from "../utilis/api_response.js";
import { require_authenticated_user } from "../utilis/validation.js";

const publish_video=async_handler(async(req,res)=>{
    const {title,description,isPublished}=req.body || {};
    const files = req.files || {};
    const video = files.video_file?.[0]?.path;
    const thumbnail = files.thumbnail?.[0]?.path;
    const clean_title = typeof title === "string" ? title.trim() : "";
    const clean_description = typeof description === "string" ? description.trim() : "";

    if (!req.user?._id || !mongoose.isValidObjectId(req.user._id)) throw new ApiError(401,"Your session is invalid or has expired.");
    if (!clean_title || !clean_description) throw new ApiError(400,"Title and description are required.");
    if (!video || !thumbnail) throw new ApiError(400,"A video file and thumbnail are required.");

    let upload_video;
    let upload_thumbnail;
    const session = await mongoose.startSession();
    try {
        await session.startTransaction();
        upload_video = await upload_image(video);
        if (!upload_video) throw new ApiError(502,"The video could not be uploaded.");
        upload_thumbnail = await upload_image(thumbnail);
        if (!upload_thumbnail) throw new ApiError(502,"The thumbnail could not be uploaded.");

        const [video_document] = await Video.create([{
            video_file:upload_video.secure_url,
            thumbnail:upload_thumbnail.secure_url,
            title:clean_title,
            description:clean_description,
            isPublished:typeof isPublished === "boolean" ? isPublished : true,
            owner:req.user._id,
            duration:upload_video.duration
        }], {session});

        await session.commitTransaction();
        res.status(201).json(new ApiResponse(201,video_document,"Video published successfully."));
    } catch (error) {
        if (session.inTransaction()) await session.abortTransaction();
        if (upload_video?.public_id) await delete_image(upload_video.public_id,"video").catch(() => {});
        if (upload_thumbnail?.public_id) await delete_image(upload_thumbnail.public_id).catch(() => {});
        throw error;
    } finally {
        await session.endSession();
    }
})

const get_video_by_id = async_handler(async(req,res)=>{
    const {video_id}=req.params;

    if(!video_id?.trim() || !mongoose.isValidObjectId(video_id)){
        throw new ApiError(400,"Please provide a valid video ID.");
        }

    const video=await Video.aggregate([
        {
            $match:{
                _id:new mongoose.Types.ObjectId(video_id)
            }
        },
    ])

    if(video?.length === 0){
        throw new ApiError(404,"Video not found.");
    }
   

    res.status(200).json(new ApiResponse(200,video[0],`Video Fetched Successfully`));
})

const update_video_details = async_handler(async(req,res)=>{
    

    const {video_id}=req.params;
    require_authenticated_user(req);
        if(!video_id?.trim() || !mongoose.isValidObjectId(video_id)){
            throw new ApiError(400,"Please provide a valid video ID.");
    }

    

    const {title,description,isPublished}=req.body || {};
    if (typeof title !== "string" || !title.trim() || typeof description !== "string" || !description.trim()) {
        throw new ApiError(400,"Title and description are required.");
    }

    const updated_video=await Video.findOneAndUpdate(
        {_id:new mongoose.Types.ObjectId(video_id),
            owner:new mongoose.Types.ObjectId(req.user?._id)

        },

        {
            $set: {  
                title:title.trim(),
                description:description.trim(),
                isPublished:isPublished,
            }
            
        },
        {
            new :true,
            runValidators:true

        }
    );

    if (!updated_video) throw new ApiError(404,"Video not found or you do not own it.");

res.status(200).json(new ApiResponse(200,updated_video,"Video details updated successfully."));
})

const update_thumbnail=async_handler(async(req,res)=>{
    
    const {video_id}=req.params;
    require_authenticated_user(req);

        if(!video_id?.trim() || !mongoose.isValidObjectId(video_id)){
            throw new ApiError(400,"Please provide a valid video ID.");
    }

    if(!req.file?.path){
        throw new ApiError(400,"A thumbnail is required.");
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
    const old_thumbnail_url = video.thumbnail;
    
    const upload_thumbnail=await upload_image(req.file.path);

    if(!upload_thumbnail){
        throw new ApiError(502,"The thumbnail could not be uploaded.");
    }
    const session = await mongoose.startSession();
    try {
        await session.startTransaction();
        video.thumbnail=upload_thumbnail.secure_url;
        await video.save({validateBeforeSave:false, session});
        await session.commitTransaction();

        const old_thumbnail_id=await extract_id(old_thumbnail_url);
        if (old_thumbnail_id) await delete_image(old_thumbnail_id).catch(() => {});
        res.status(200).json(new ApiResponse(200,video,"Video thumbnail updated successfully."));
    } catch (error) {
        if (session.inTransaction()) await session.abortTransaction();
        await delete_image(upload_thumbnail.public_id).catch(() => {});
        throw error;
    } finally {
        await session.endSession();
    }


    
})

const deleteVideo = async_handler(async (req, res) => {
    const { video_id } = req.params;
    require_authenticated_user(req);
     if(!video_id?.trim() || !mongoose.isValidObjectId(video_id)){
         throw new ApiError(400,"Please provide a valid video ID.");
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


    const response=await Video.deleteOne({ _id: video._id, owner:req.user._id });
    if(response.deletedCount !== 1) throw new ApiError(404,"Video could not be deleted.");

    const delete_video=video_public ? await delete_image(video_public,"video") : null;
    const delete_thumbnail=thumbnail_public ? await delete_image(thumbnail_public) : null;
    if((delete_video && delete_video.result !== "ok") || (delete_thumbnail && delete_thumbnail.result !== "ok")) {
        throw new ApiError(502,"The video was deleted, but one or more Cloudinary files could not be removed.");
    }
    res.status(200).json(new ApiResponse(200,{deletedCount:response.deletedCount},"Video deleted successfully."));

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
    if(!video_id?.trim() || !mongoose.isValidObjectId(video_id)){
        throw new ApiError(400,"Please provide a valid video ID.");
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

const get_number_likes = async_handler(async(req,res)=>{
    const {video_id} = req.params;
 if(!video_id || !video_id.trim() || !mongoose.isValidObjectId(video_id)){
     throw new ApiError(400,"Please provide a valid video ID.");
    }

    const response=await Video.findById(video_id);
       if(!response){
        throw new ApiError(404,"Video likes could not be retrieved.");
    }

    res.status(200).json(new ApiResponse(200,response.likes,`Video Likes Fetched Successfully`));
    

 })





export {publish_video,get_video_by_id,update_video_details,deleteVideo,update_thumbnail,getvideos,increment_views,get_number_likes};