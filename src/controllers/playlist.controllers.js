import {Playlist} from '../models/playlist.model.js';
import ApiError from '../utilis/api_error.js';
import async_handler from '../utilis/async_handler.js'
import ApiResponse from '../utilis/api_response.js'
import { User } from '../models/user.model.js';
import mongoose from 'mongoose';
import { get_body } from "../utilis/validation.js";

const is_non_empty_string = (value) => typeof value === "string" && value.trim().length > 0;
const is_valid_id = (value) => is_non_empty_string(value) && mongoose.isValidObjectId(value);

const create_playlist=async_handler(async(req,res)=>{
    if (!req.user?._id || !mongoose.isValidObjectId(req.user._id)) throw new ApiError(401,"Your session is invalid or has expired.");
    const {name,description}=get_body(req);
    if(!is_non_empty_string(name) || !is_non_empty_string(description)) throw new ApiError(400,"Playlist name and description are required.");
    const playlist=await Playlist.create({
        name:name.trim(),
        description:description.trim(),
        user:req.user._id
    });
    if(!playlist){
            throw new ApiError(500,"Playlist creation failed.");
    }

    res.status(201).json(new ApiResponse(201,playlist,"Playlist created successfully."));
});

const get_user_playlist=async_handler(async(req,res)=>{
    const {user_id}=req.params;

        if(!is_valid_id(user_id)){
            throw new ApiError(400,"Please provide a valid user ID.");
    }

    const all_playlist=await User.aggregate([
        {
            $match:{
                _id:new mongoose.Types.ObjectId(user_id)
            }
        },
        {
            $lookup:{
                from:"playlists",
                localField:"_id",
                foreignField:"user",
                as:"playlists",
            }
        },
        {
            $unset:["password","refresh_tokens"]
        }
    ])
        if(!all_playlist?.length){

            throw new ApiError(404,"No playlists found for this user.");
    }
    
    res.status(200).json(new ApiResponse(200,all_playlist,`Playlists Fetched Successfully`));

});

const get_playlist_byid=async_handler(async(req,res)=>{
    const {playlist_id}=req.params;
    if(!is_valid_id(playlist_id)){
        throw new ApiError(400,"Please provide a valid playlist ID.");
    }
    const playlist=await Playlist.findById(playlist_id);
    
    if(!playlist){
        
            throw new ApiError(404,`Cannot Find Playlist`);
    }
     res.status(200).json(new ApiResponse(200,playlist,`Playlists Fetched Successfully`));

});

const add_video_to_playlist=async_handler(async(req,res)=>{
    const {playlist_id,video_id}=req.params;
    if(!is_valid_id(playlist_id) || !is_valid_id(video_id)){
        throw new ApiError(400,"Please provide valid playlist and video IDs.");
    }


    const response=await Playlist.findOneAndUpdate({
            _id:playlist_id,
            user:req.user?._id
        },
        {
            $addToSet:{
                vidoes:req.params.video_id
            }
        },
        {
            new : true,
            runValidators:true
        }
    );
    if(!response){
        
            throw new ApiError(404,"Playlist not found or you do not own it.");
    }

    res.status(200).json(new ApiResponse(200,response,`Playlists Edited Successfully`));

})

const remove_video_to_playlist=async_handler(async(req,res)=>{
    const {playlist_id,video_id}=req.params;
    if(!is_valid_id(playlist_id) || !is_valid_id(video_id)){
        throw new ApiError(400,"Please provide valid playlist and video IDs.");
    }

    const response=await Playlist.findOneAndUpdate({
            _id:playlist_id,
            user:req.user?._id
        },
        {
            $pull:{
                vidoes:req.params.video_id
            }
        },
        {
            new : true,
            runValidators:true
        }
    );
    if(!response){
        
            throw new ApiError(404,"Playlist not found or you do not own it.");
    }

    res.status(200).json(new ApiResponse(200,response,`Playlists removed Successfully`));

})

const delete_playlist=async_handler(async(req,res)=>{
    const {playlist_id}=req.params;
    
         if(!is_valid_id(playlist_id)){
          throw new ApiError(400,"Please provide a valid playlist ID.");
    }

    const response=await Playlist.findOneAndDelete(
           {
            _id:new mongoose.Types.ObjectId(playlist_id),
            user:new mongoose.Types.ObjectId(req.user?._id)
        },
    );

     if(!response){
            throw new ApiError(404,"Playlist not found or you do not own it.");
    }

    res.status(200).json(new ApiResponse(200,response,`Playlists Deleted Successfully`));


})

const update_playlist=async_handler(async(req,res)=>{
    const {playlist_id}=req.params;
         if(!is_valid_id(playlist_id)){
          throw new ApiError(400,"Please provide a valid playlist ID.");
    }
            const {name,description}=get_body(req);
        if(!is_non_empty_string(name) || !is_non_empty_string(description)){
                throw new ApiError(400,"Playlist name and description are required.");
    } 

    const response=await Playlist.findOneAndUpdate(
        {
            _id:new mongoose.Types.ObjectId(playlist_id),
            user:new mongoose.Types.ObjectId(req.user?._id)
        },
        {
           $set:{
                name:name.trim(),
                description:description.trim()
            }
        },
        {
            new :true,
            runValidators:true
        }
    );

   if(!response){
            throw new ApiError(404,"Playlist not found or you do not own it.");
    }

    res.status(200).json(new ApiResponse(200,response,`Playlists updated Successfully`));

})



export {create_playlist,get_user_playlist,get_playlist_byid,add_video_to_playlist,remove_video_to_playlist,delete_playlist,update_playlist};