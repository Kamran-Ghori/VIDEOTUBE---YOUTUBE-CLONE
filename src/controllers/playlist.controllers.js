import {Playlist} from '../models/playlist.model.js';
import ApiError from '../utilis/api_error.js';
import async_handler from '../utilis/async_handler.js'
import ApiResponse from '../utilis/api_response.js'
import { User } from '../models/user.model.js';
import mongoose from 'mongoose';

const create_playlist=async_handler(async(req,res)=>{
    const {user_id}=req.user?._id;
    if(!user_id?.trim() === ""){
        throw new ApiError(404,`User not found`);
    }
    const {name,description}=req?.body;
    if(name?.trim() === "" || description?.trim() === ""){
        throw new ApiError(404,`Both name and description is required`);
    } 
    const playlist=await Playlist.create({
        name:name,
        description:description,
        user:req.user?._id
    });
    if(!playlist){
            throw new ApiError(404,`Playlist creation failed`);
    }

    res.status(200).json(new ApiResponse(200,playlist,`Playlist created successfully`));
});

const get_user_playlist=async_handler(async(req,res)=>{
    const {user_id}=req.params;

    if(user_id.trim() === ""){
          throw new ApiError(404,`Enter the user ID`);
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
    if(!all_playlist){

            throw new ApiError(404,`Playlist Fetched Failed`);
    }
    
    res.status(200).json(new ApiResponse(200,all_playlist,`Playlists Fetched Successfully`));

});

const get_playlist_byid=async_handler(async(req,res)=>{
    const {playlist_id}=req.params;
     if(playlist_id.trim() === ""){
          throw new ApiError(404,`Enter the playlist ID`);
    }
    const playlist=await Playlist.findById(playlist_id);
    
    if(!playlist){
        
            throw new ApiError(404,`Cannot Find Playlist`);
    }
     res.status(200).json(new ApiResponse(200,playlist,`Playlists Fetched Successfully`));

});

const add_video_to_playlist=async_handler(async(req,res)=>{
    const {playlist_id,video_id}=req.params;
     if(playlist_id.trim() === "" || video_id.trim() === ""){
          throw new ApiError(404,`Enter both the playlist ID and video ID`);
    }


    const response=await Playlist.findByIdAndUpdate(playlist_id,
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
        
            throw new ApiError(404,`Cannot add video to Playlist`);
    }

    res.status(200).json(new ApiResponse(200,response,`Playlists Edited Successfully`));

})

const remove_video_to_playlist=async_handler(async(req,res)=>{
    const {playlist_id,video_id}=req.params;
     if(playlist_id.trim() === "" || video_id.trim() === ""){
          throw new ApiError(404,`Enter both the playlist ID and video ID`);
    }

    const response=await Playlist.findByIdAndUpdate(playlist_id,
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
        
            throw new ApiError(404,`Cannot remove video to Playlist`);
    }

    res.status(200).json(new ApiResponse(200,response,`Playlists removed Successfully`));

})

const delete_playlist=async_handler(async(req,res)=>{
    const {playlist_id}=req.params;
    
         if(playlist_id.trim() === "" ){
          throw new ApiError(404,`Enter the playlist ID `);
    }

    const response=await Playlist.findOneAndDelete(
           {
            _id:new mongoose.Types.ObjectId(playlist_id),
            user:new mongoose.Types.ObjectId(req.user?._id)
        },
    );

     if(!response){
            throw new ApiError(404,`Cannot delete the playlist`);
    }

    res.status(200).json(new ApiResponse(200,response,`Playlists Deleted Successfully`));


})

const update_playlist=async_handler(async(req,res)=>{
    const {playlist_id}=req.params;
         if(playlist_id.trim() === "" ){
          throw new ApiError(404,`Enter the playlist ID `);
    }
      const {name,description}=req?.body;
    if(name?.trim() === "" || description?.trim() === ""){
        throw new ApiError(404,`Both name and description is required`);
    } 

    const response=await Playlist.findOneAndUpdate(
        {
            _id:new mongoose.Types.ObjectId(playlist_id),
            user:new mongoose.Types.ObjectId(req.user?._id)
        },
        {
           $set:{
                name:name?.trim(),
                description:description?.trim()
            }
        },
        {
            new :true,
            runValidators:true
        }
    );

   if(!response){
            throw new ApiError(404,`Cannot Update Playlist`);
    }

    res.status(200).json(new ApiResponse(200,response,`Playlists updated Successfully`));

})



export {create_playlist,get_user_playlist,get_playlist_byid,add_video_to_playlist,remove_video_to_playlist,delete_playlist,update_playlist};