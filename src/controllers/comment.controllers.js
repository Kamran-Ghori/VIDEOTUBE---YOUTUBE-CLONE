import { Comment } from "../models/comment.model.js";
import ApiError from '../utilis/api_error.js';
import async_handler from '../utilis/async_handler.js'
import ApiResponse from '../utilis/api_response.js'
import mongoose from 'mongoose';
import { Video } from "../models/video.model.js";
const decode_cursor = (object) => {
    if (!object) return null;
    try {
        return JSON.parse(Buffer.from(object, "base64").toString("utf8"));
    } catch (error) {
        throw new ApiError(400, "Invalid cursor");
    }
};

const encode_cursor = (object) => {
    if (!object) return null;
    return Buffer.from(JSON.stringify(object), "utf8").toString("base64");
};

const get_videos_comment = async_handler(async (req, res) => {
    const { video_id } = req.params;
    const sortBy = req.query.sortBy || "recent";
    const requestedLimit = parseInt(req.query.limit, 10) || 5;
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
                    { fetched_data: [], cursor: receivedCursor, hasPage: false },
                    "No more comments available"
                )
            );
        }
    }
console.log(cursor);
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

        default:
            throw new ApiError(400, "Invalid sortBy option");
    }

    const data=await Video.aggregate([ { $match:{ _id:new mongoose.Types.ObjectId(video_id) } }, { $lookup:{ from:"comments", localField:"_id", foreignField:"video", as:"comments", pipeline:[ { $match:query }, { $sort:sort }, { $limit: limit+1, } ] } } ]);
  if (data.length === 0) {
    throw new ApiError(404, "Video not found");
}
console.log(data);
    const comments=(Object.values(data[0].comments));
console.log(comments);
    const hasPage = comments.length > limit;

    if (hasPage) {
        comments.pop();
    }

    if (comments.length === 0) {
        return res.status(200).json(
            new ApiResponse(
                200,
                { fetched_data: [], cursor: null, hasPage: false },
                "No comments available"
            )
        );
    }

    const lastComment = comments[comments.length - 1];

    let nextCursorObject = { hasPage };

    switch (sortBy) {
        case "recent":
        case "oldest": {
            nextCursorObject.createdAt = lastComment.createdAt;
            nextCursorObject._id = lastComment._id;
            break;
        }
        case "most_liked": {
            nextCursorObject.likes = lastComment.likes;
            nextCursorObject._id = lastComment._id;
            break;
        }
    }

    console.log(`sending cursor`,nextCursorObject);
    const encodedNextCursor = encode_cursor(nextCursorObject);

    return res.status(200).json(
        new ApiResponse(
            200,
            { fetched_data: comments, cursor: encodedNextCursor, hasPage },
            "Comments fetched successfully"
        )
    );
});

const add_comment=async_handler(async(req,res)=>{
    const {video_id}= req.params;
    if(!video_id || !video_id.trim()){
        throw new ApiError(400, "Video ID is required");
    }
    const {content}=req.body;
    if (!content || !content.trim()) {
        throw new ApiError(400, "Content cannot be empty");
    }

    const video=await Video.findById(video_id);
    if(!video){
        throw new ApiError(400, "Video not found");
    }
    
    const response=await Comment.create({
        content:content,
        video:video_id,
        owner:req.user._id
    })

    if(!response){
        throw new ApiError(400, "Cannot Add comment");
    }

    res.status(200).json(new ApiResponse(200,{response},`Comment Added Successfully`));


})

const update_comment=async_handler(async(req,res)=>{
    const {comment_id }= req.params;
    if(!comment_id){
        throw new ApiError(404,`Enter a comment id`);
    }
    const {content}=req.body;
    if(!content || !content?.trim()){
        
        throw new ApiError(404,`content is missing`);
    }

    const response=await Comment.findOneAndUpdate(
        {
            _id:new mongoose.Types.ObjectId(comment_id),
            owner:req.user?._id
        },
        {
            $set:{
                content:content
            }
        },
        {
            new:true,
            runValidators:true
        }
    )
    if(!response){
        
        throw new ApiError(400, "Cannot Update comment");
    }

    res.status(200).json(new ApiResponse(200,{response},`Comment Updated Successfully`));
})

const delete_comment=async_handler(async(req,res)=>{
    const {comment_id}=req.params;
      if(!comment_id){
        throw new ApiError(404,`Enter a comment id`);
    }
    const response=await Comment.findOneAndDelete(
        {
             _id:new mongoose.Types.ObjectId(comment_id),
            owner:req.user?._id
        }
    )
      if(!response){
        
        throw new ApiError(400, "Cannot delete comment");
    }

    res.status(200).json(new ApiResponse(200,{response},`Comment deleted Successfully`));

})

const increment_likes=async_handler(async(req,res)=>{
     const {comment_id}=req.params;
    if(comment_id?.trim() === ""){
        throw new ApiError(404,`Enter comment ID`)
    }
    const response=await Comment.findByIdAndUpdate(comment_id,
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
     const {comment_id}=req.params;
    if(comment_id?.trim() === ""){
        throw new ApiError(404,`Enter comment ID`)
    }
    const response=await Comment.findByIdAndUpdate(comment_id,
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


export{add_comment,get_videos_comment,update_comment,delete_comment,increment_likes,decrement_likes}