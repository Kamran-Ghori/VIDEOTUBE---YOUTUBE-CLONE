import async_handler from "../utilis/async_handler.js";
import { User } from "../models/user.model.js";
import ApiError from "../utilis/api_error.js";
import ApiResponse from "../utilis/api_response.js";
import {upload_image,delete_image, extract_id} from "../utilis/cloudinary.js";
import  jwt  from "jsonwebtoken";
import mongoose from "mongoose";
import { Video } from "../models/video.model.js";


const register_user = async_handler(async (req,res)=>{

    const data=req.body;

    const image =req.files;

if (!data.username) {
    throw new ApiError(400, "Username is required");
}

if (!data.email) {
    throw new ApiError(400, "Email is required");
}

if (!data.fullname) {
    throw new ApiError(400, "Fullname is required");
}

if (!data.password) {
    throw new ApiError(400, "Password is required");
}

const user_exist=await User.findOne({
    $or:[{username:data.username},{email:data.email}]
})

if(user_exist){
    throw new ApiError(409,"USER WITH EMAIL OR USERNAME ALREADY EXIST");
}

    const avatar_local_path = image?.avatar?.[0]?.path;
    
    const cover_image_local_path = image?.cover_image?.[0]?.path;
    
    if(!avatar_local_path){
        throw new ApiError(404,"AVATAR FILES IS REQUIRED");
    }
    const avatar_cloudinary=await upload_image(avatar_local_path);
    if(!avatar_cloudinary){
        throw new ApiError(500,"AVATAR UPLOAD FAILED");
    }
    
    let cover_image_cloudinary=null ;
    if(cover_image_local_path){
        cover_image_cloudinary=await upload_image(cover_image_local_path);
        if(!cover_image_cloudinary){
           await delete_image(avatar_cloudinary.public_id);
            throw new ApiError(404,"COVER IMAGE UPLOAD FAILED")
        }
    }

    const newUser=await User.create({
        username:data.username,
        email:data.email,
        fullname:data.fullname.trim(),
        avatar:avatar_cloudinary.secure_url,
        cover_image:cover_image_cloudinary,
        watch_history:data.watch_history,
        password:data.password,
    })

    const response=await User.findById(newUser._id).select("-password -refesh_tokens");
   if(!response){
    throw new ApiError(404,"USER CREATION FAILED");
   }
    return res.status(200).json(new ApiResponse(200,response,"USER SIGN-IN SUCCESSFULL"));
})

const login_user =  async_handler(async(req,res)=>{
    const data=req.body;
  
    
    if( (data.username?.trim() === "" && data.email?.trim() ==="")  || data.password?.trim() === ""){
        throw new ApiError(404,"INPUT FIELD IS MISSING");
    }

    const user_exist=await User.findOne({
    $or:[{username:data.username?.trim()},{email:data.email?.trim()}]
});
    if(!user_exist){
        throw new ApiError(409,"INVALID CREDENTIALS");
    }

    const result = await user_exist.isPasswordCorrect(data.password?.trim() );
    if(!result){
        throw new ApiError(404,"INCORRECT CREDENTIALS");
    }


    const AT=await user_exist.generate_access_token();
    const RAT=await user_exist.generate_refresh_token();

    user_exist.refresh_tokens=RAT;
     await user_exist.save({validateBeforeSave:false});

    res.cookie("Refresh",RAT,{
        httpOnly: true,
        secure:true,
        sameSite:"strict"
    });
    res.cookie("Access_Token",AT,{
        httpOnly: true,
        secure:true,
        sameSite:"strict"
    });

      const response=await User.findById(user_exist._id).select("-password -refresh_tokens");
   if(!response){
    throw new ApiError(404,"USER CREATION FAILED");
   }
    return res.status(200).json(new ApiResponse(200,response,"USER SIGN-IN SUCCESSFULL"));

});

const logout_user = async_handler(async(req,res)=>{

    const user=await User.findByIdAndUpdate(req?.user?._id,{
        $unset:{refresh_tokens:1}
    },
    {new:true}
);
const options={
    httpOnly:true,
    secure:true,
    sameSite:"strict"
}

res.status(200).clearCookie("Refresh",options).clearCookie("Access_Token",options).json(new ApiResponse(200,{},"LOGOUT SUCCESSFULL"))


});

const Refresh_Access_Token = async_handler(async(req,res)=>{
    const token=req.cookies?.Refresh || req.header("Authorization")?.replace("Bearer ", "");
    if(!token){
        throw new ApiError(404,'INVALID REFRESH TOKEN');
    }

    const decoded=await jwt.verify(token,process.env.REFRESH_TOKEN_SECRET);
    const user=await User.findById(decoded._id);

    if(!user){
        throw new ApiError(404,'INVALID REFRESH TOKEN');
    }

    if(token !== user?.refresh_tokens){
             throw new ApiError(404,'INVALID REFRESH TOKEN');
    }
    
    const AT=await user.generate_access_token();

    res.cookie("Access_Token",AT,{
        httpOnly: true,
        secure:true,
        sameSite:"strict"
    });

    res.status(200).json(new ApiResponse(200,{},"ACCESS TOKEN GENERATED SUCCESSFULLY"))
})

const change_password = async_handler(async(req,res)=>{
    const {old_password,new_password}=req.body;
    if(old_password.trim() === "" || new_password.trim() === ""){
        throw new ApiError(404,"INCORRECT CREDENTIALS");
    }
    const user=await User.findById(req.user?._id);
    if(!user){
        throw new ApiError(404,"USER NOT FOUND");
    }
    if(!(await user.isPasswordCorrect(old_password?.trim()))){
        throw new ApiError(404,"INCORRECT OLD PASSWORD");
    }

    user.password=new_password;
    await user.save({validateBeforeSave:false});
    const user_=await User.findById(req.user?._id);

    res.status(200).json(new ApiResponse(200,{},"PASSWORD CHANGES SUCCESSFULLY"));

})

const get_loggedin_user = async_handler(async(req,res)=>{
    res.status(200).json(new ApiResponse(200,req.user,"USER DATA FETCHED"));
})

const update_user_profile=async_handler(async(req,res)=>{
    const {username,email,fullname}=req.body;
    
    
    let updated={};

    if(username?.trim() && (username?.trim() !== req.user?.username)){
        updated.username=username.trim();
    }

    
    if(email?.trim() && (email?.trim() !== req.user?.email)){
        updated.email=email.trim();
    }
    
    if(fullname?.trim() && (fullname?.trim() !== req.user?.fullname)){
        updated.fullname=fullname.trim();
    }

    if(Object.keys(updated).length === 0){
        throw new ApiError(200,"NO CHANGE IN THE FIELDS");
    }

    
    const user=await User.findByIdAndUpdate(req.user._id,
        {
            $set:updated
        },
        {
            returnDocument:'after',
            runValidators:true,
        }
    ).select("-password -refresh_tokens");
    if(!user){
        throw new ApiError(404,"USER WITH THESE DETAILS ALREADY EXIST");
    }

    res.status(200).json(new ApiResponse(200,user,`INFO CHANGES SUCCESSFULLY`));
})

const update_user_avatar=async_handler(async(req,res)=>{

    if(req.file?.path === ""){
        throw new ApiError(400, "Avatar file is required");
    }

    const new_image = await upload_image(req.file?.path);
    
    if(!new_image){
        throw new ApiError(404,"CLOUDINARY PICTURE UPLOAD FAILED");
    }

    if(req.user?.avatar){
    const public_id=await extract_id(req.user?.avatar);
    if(!public_id){
        await delete_image(new_image.public_id)
        throw new ApiError(500,`AVATAR FAILED TO CHANGED`);
    }
    await delete_image(public_id);
}


    

    const user=await User.findByIdAndUpdate(req.user?._id,
        {$set:
            {
                avatar:new_image.url
            }
        },
        {
              returnDocument:'after',
            runValidators:true,
        }
    ).select("-password -refresh_tokens")

    if(!user){
        await delete_image(new_image.public_id);
        throw new ApiError(404,`CANNOT UPDATE AVATAR`);
    }
    res.status(200).json(new ApiResponse(200,user,`AVATAR UPDATED SUCCESSFULLY`));

});

const update_user_profile_image =async_handler(async(req,res)=>{

    if(req.file?.path === ""){
        throw new ApiError(400, "Cover Image file is required");
    }

    const new_image = await upload_image(req.file?.path);
    
    if(!new_image){
        throw new ApiError(404,"CLOUDINARY PICTURE UPLOAD FAILED");
    }

   if(req.user?.cover_image){
    const public_id=await extract_id(req.user?.cover_image);
    if(!public_id){
        await delete_image(new_image.public_id);
        throw new ApiError(500,`Cover Image FAILED TO CHANGED`);
        
    }
    await delete_image(public_id);
}



    const user=await User.findByIdAndUpdate(req.user?._id,
        {$set:
            {
              cover_image:new_image.url
            }
        },
        {
              returnDocument:'after',
            runValidators:true,
        }
    ).select("-password -refresh_tokens");

    if(!user){
        await delete_image(new_image.public_id);
        throw new ApiError(404,`CANNOT UPDATE COVER IMAGE`);
    }
    res.status(200).json(new ApiResponse(200,user,`COVER IMAGE UPDATED SUCCESSFULLY`));

});

const get_channel_profile=async_handler(async(req,res)=>{
    const {username}=req.params;
    
    if(!username?.trim()){
        throw new ApiError(400,`username is missing`);
    }

    const channel=await User.aggregate([
        {
            $match:{
                username:username?.toLowerCase().trim()
            }
        },
        {
                $lookup:{
                    from:"subscriptions",
                    localField:"_id",
                    foreignField:"channel",
                    as:"subscribers"
                }
        },
        {
                $lookup:{
                    from:"subscriptions",
                    localField:"_id",
                    foreignField:"subscribers",
                    as:"subscribe_to"
                }
        },
        {
            $addFields:{
                subscriber_count:{$size:"$subscribers"},
                subscribe_to_count:{$size:"$subscribe_to"},
                issubscribed:{
                    $cond:{
                        if:{$in:[req.user?._id,"$subscribers.subscribers"]},
                        then:true,
                        else:false
                    }
                }
            }
        },
        {
            $project:{
                fullname:1,
                username:1,
                email:1,
                subscriber_count:1,
                subscribe_to_count:1,
                issubscribed:1,
                avatar:1,
                cover_image:1,
                createdAt:1
            }
        }
    ]);

    if(!channel?.length){
        throw new ApiError(400,`no channel found`);
    }

    res.status(200).json(new ApiResponse(200,channel[0],`Channel found successfully`));

})

const get_watch_history=async_handler(async(req,res)=>{
    const history=await User.aggregate([
        {
            $match:{
                _id:new mongoose.Types.ObjectId(req.user._id)
            }
        },
        {
            $lookup:{
                from:"vidoes",
                localField:"watch_history",
                foreignField:"_id",
                as:"vidoes",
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
        
            res.status(200).json(new ApiResponse(200,history.vidoes,"watch history send successfully"))
})

const add_video_to_history=async_handler(async(req,res)=>{
    const {video_id}=req.params;
    if(!video_id || !video_id.trim()){
        throw new ApiError(404,`Enter video id`);
    }
    const video=await Video.findById(video_id);
    if(!video){
        throw new ApiError(404,`Video not found`);
    }
    const response=await User.findByIdAndUpdate(req.user?._id,
        {
            $push:{
                watch_history:video?._id
            }
        }
    )
    if(!response){
        throw new ApiError(404,`Cannot Add video to watch history`);
    }
    
            res.status(200).json(new ApiResponse(200,{},"watch history updated successfully"))
})

export  {register_user, login_user,logout_user,Refresh_Access_Token,change_password,get_loggedin_user,update_user_profile,update_user_avatar,update_user_profile_image,get_channel_profile,get_watch_history,add_video_to_history};
