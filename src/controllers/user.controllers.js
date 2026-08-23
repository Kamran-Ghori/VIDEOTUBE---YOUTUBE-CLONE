import async_handler from "../utilis/async_handler.js";
import { User } from "../models/user.model.js";
import ApiError from "../utilis/api_error.js";
import ApiResponse from "../utilis/api_response.js";
import {upload_image,delete_image, extract_id,remove_local_file} from "../utilis/cloudinary.js";
import  jwt  from "jsonwebtoken";
import mongoose from "mongoose";
import { Video } from "../models/video.model.js";

const is_non_empty_string = (value) => typeof value === "string" && value.trim().length > 0;
const email_pattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;


const register_user = async_handler(async (req,res)=>{
    const data = req.body || {};
    const image = req.files || {};
    const avatar_local_path = image.avatar?.[0]?.path;
    const cover_image_local_path = image.cover_image?.[0]?.path;
    let avatar_cloudinary;
    let cover_image_cloudinary;
    const session = await mongoose.startSession();

    try {
        const username = typeof data.username === "string" ? data.username.trim() : "";
        const email = typeof data.email === "string" ? data.email.trim().toLowerCase() : "";
        const fullname = typeof data.fullname === "string" ? data.fullname.trim() : "";
        const password = typeof data.password === "string" ? data.password : "";

        if (!username || !email || !fullname || !password) {
            throw new ApiError(400, "Username, email, full name, and password are required.");
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            throw new ApiError(400, "Please provide a valid email address.");
        }
        if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&_\-#])[A-Za-z\d@$!%*?&_\-#]+$/.test(password)) {
            throw new ApiError(400, "Password must contain upper and lowercase letters, a number, and a special character.");
        }
        if (!avatar_local_path) {
            throw new ApiError(400, "An avatar image is required.");
        }

        await session.startTransaction();
        const user_exist = await User.findOne({$or: [{username}, {email}]}).session(session);
        if (user_exist) {
            throw new ApiError(409, "A user with this username or email already exists.");
        }

        avatar_cloudinary = await upload_image(avatar_local_path);
        if (!avatar_cloudinary) {
            throw new ApiError(502, "The avatar image could not be uploaded.");
        }
        if (cover_image_local_path) {
            cover_image_cloudinary = await upload_image(cover_image_local_path);
            if (!cover_image_cloudinary) {
                throw new ApiError(502, "The cover image could not be uploaded.");
            }
        }

        const [newUser] = await User.create([{
            username,
            email,
            fullname,
            avatar: avatar_cloudinary.secure_url,
            cover_image: cover_image_cloudinary?.secure_url,
            watch_history: data.watch_history,
            password,
        }], {session});
        const response = await User.findById(newUser._id).select("-password -refresh_tokens").session(session);
        if (!response) throw new ApiError(500, "The account could not be created.");

        await session.commitTransaction();
        return res.status(201).json(new ApiResponse(201, response, "Account registered successfully."));
    } catch (error) {
        if (session.inTransaction()) await session.abortTransaction();
        if (avatar_cloudinary?.public_id) await delete_image(avatar_cloudinary.public_id).catch(() => {});
        if (cover_image_cloudinary?.public_id) await delete_image(cover_image_cloudinary.public_id).catch(() => {});
        remove_local_file(avatar_local_path);
        remove_local_file(cover_image_local_path);
        throw error;
    } finally {
        await session.endSession();
    }
})

const login_user =  async_handler(async(req,res)=>{
    const data = req.body || {};
    const username = is_non_empty_string(data.username) ? data.username.trim() : "";
    const email = is_non_empty_string(data.email) ? data.email.trim().toLowerCase() : "";
    const password = is_non_empty_string(data.password) ? data.password.trim() : "";

    if ((!username && !email) || !password) {
        throw new ApiError(400,"Please provide a username or email and a password.");
    }
    if (email && !email_pattern.test(email)) {
        throw new ApiError(400, "Please provide a valid email address.");
    }

    const user_exist=await User.findOne({
    $or:[{username},{email}]
});
    if(!user_exist){
        throw new ApiError(401,"Invalid username/email or password.");
    }

    const result = await user_exist.isPasswordCorrect(data.password?.trim() );
    if(!result){
        throw new ApiError(401,"Invalid username/email or password.");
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
    throw new ApiError(500,"The user profile could not be loaded.");
   }
    return res.status(200).json(new ApiResponse(200,response,"USER SIGN-IN SUCCESSFULL"));

});

const logout_user = async_handler(async(req,res)=>{
    if (!req.user?._id || !mongoose.isValidObjectId(req.user._id)) {
        throw new ApiError(401, "Your session is invalid or has expired.");
    }
    const user=await User.findByIdAndUpdate(req?.user?._id,{
        $unset:{refresh_tokens:1}
    },
    {new:true}
);
    if (!user) throw new ApiError(404, "User account not found.");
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
        throw new ApiError(401,'A refresh token is required.');
    }

    const decoded=await jwt.verify(token,process.env.REFRESH_TOKEN_SECRET);
    const user=await User.findById(decoded._id);

    if(!user){
        throw new ApiError(401,'The refresh token is invalid or has expired.');
    }

    if(token !== user?.refresh_tokens){
             throw new ApiError(401,'The refresh token is invalid or has expired.');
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
    const {old_password,new_password} = req.body || {};
    if (!is_non_empty_string(old_password) || !is_non_empty_string(new_password)) {
        throw new ApiError(400,"Current and new passwords are required.");
    }
    if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&_\-#])[A-Za-z\d@$!%*?&_\-#]+$/.test(new_password)) {
        throw new ApiError(400, "The new password must contain upper and lowercase letters, a number, and a special character.");
    }
    if (!req.user?._id || !mongoose.isValidObjectId(req.user._id)) throw new ApiError(401, "Your session is invalid or has expired.");
    const user=await User.findById(req.user?._id);
    if(!user){
        throw new ApiError(404,"User account not found.");
    }
    if(!(await user.isPasswordCorrect(old_password?.trim()))){
        throw new ApiError(401,"The current password is incorrect.");
    }

    user.password=new_password;
    await user.save({validateBeforeSave:false});
    const user_=await User.findById(req.user?._id);

    res.status(200).json(new ApiResponse(200,{},"PASSWORD CHANGES SUCCESSFULLY"));

})

const get_loggedin_user = async_handler(async(req,res)=>{
    if (!req.user) throw new ApiError(401, "Your session is invalid or has expired.");
    res.status(200).json(new ApiResponse(200,req.user,"USER DATA FETCHED"));
})

const update_user_profile=async_handler(async(req,res)=>{
    const {username,email,fullname} = req.body || {};
    
    
    let updated={};

    if (username !== undefined && !is_non_empty_string(username)) throw new ApiError(400, "Username cannot be empty.");
    if (email !== undefined && (!is_non_empty_string(email) || !email_pattern.test(email.trim()))) throw new ApiError(400, "Please provide a valid email address.");
    if (fullname !== undefined && !is_non_empty_string(fullname)) throw new ApiError(400, "Full name cannot be empty.");
    if (!req.user?._id || !mongoose.isValidObjectId(req.user._id)) throw new ApiError(401, "Your session is invalid or has expired.");

    if(username?.trim() && (username.trim() !== req.user?.username)){
        updated.username=username.trim();
    }

    
    if(email?.trim() && (email.trim().toLowerCase() !== req.user?.email)){
        updated.email=email.trim().toLowerCase();
    }
    
    if(fullname?.trim() && (fullname?.trim() !== req.user?.fullname)){
        updated.fullname=fullname.trim();
    }

    if(Object.keys(updated).length === 0){
        throw new ApiError(400,"Please provide at least one changed profile field.");
    }

    
    const session = await mongoose.startSession();
    try {
        await session.startTransaction();
        const user=await User.findByIdAndUpdate(req.user._id,
            {$set:updated},
            {returnDocument:'after', runValidators:true, session}
        ).select("-password -refresh_tokens").session(session);
        if(!user) throw new ApiError(404,"User account not found.");

        await session.commitTransaction();
        res.status(200).json(new ApiResponse(200,user,"Profile updated successfully."));
    } catch (error) {
        if (session.inTransaction()) await session.abortTransaction();
        throw error;
    } finally {
        await session.endSession();
    }
})

const update_user_avatar=async_handler(async(req,res)=>{
    if (!req.user?._id || !mongoose.isValidObjectId(req.user._id)) throw new ApiError(401, "Your session is invalid or has expired.");
    if (!is_non_empty_string(req.file?.path)) throw new ApiError(400, "An avatar image is required.");

    const new_image = await upload_image(req.file?.path);
    
    if(!new_image) throw new ApiError(502,"The avatar image could not be uploaded.");

    const session = await mongoose.startSession();
    try {
        await session.startTransaction();
        const user=await User.findByIdAndUpdate(req.user?._id,
            {$set:{avatar:new_image.secure_url}},
            {returnDocument:'after', runValidators:true, session}
        ).select("-password -refresh_tokens").session(session);
        if(!user) throw new ApiError(404,"User account not found.");

        await session.commitTransaction();
        const old_public_id = await extract_id(req.user.avatar);
        if (old_public_id) await delete_image(old_public_id);
        res.status(200).json(new ApiResponse(200,user,"Avatar updated successfully."));
    } catch (error) {
        if (session.inTransaction()) await session.abortTransaction();
        await delete_image(new_image.public_id).catch(() => {});
        throw error;
    } finally {
        await session.endSession();
    }

});

const update_user_profile_image =async_handler(async(req,res)=>{
    if (!req.user?._id || !mongoose.isValidObjectId(req.user._id)) throw new ApiError(401, "Your session is invalid or has expired.");
    if (!is_non_empty_string(req.file?.path)) throw new ApiError(400, "A cover image is required.");

    const new_image = await upload_image(req.file?.path);
    
    if(!new_image) throw new ApiError(502,"The cover image could not be uploaded.");

    const session = await mongoose.startSession();
    try {
        await session.startTransaction();
        const user=await User.findByIdAndUpdate(req.user?._id,
            {$set:{cover_image:new_image.secure_url}},
            {returnDocument:'after', runValidators:true, session}
        ).select("-password -refresh_tokens").session(session);
        if(!user) throw new ApiError(404,"User account not found.");

        await session.commitTransaction();
        const old_public_id = await extract_id(req.user.cover_image);
        if (old_public_id) await delete_image(old_public_id);
        res.status(200).json(new ApiResponse(200,user,"Cover image updated successfully."));
    } catch (error) {
        if (session.inTransaction()) await session.abortTransaction();
        await delete_image(new_image.public_id).catch(() => {});
        throw error;
    } finally {
        await session.endSession();
    }

});

const get_channel_profile=async_handler(async(req,res)=>{
    const {username}=req.params;
    
    if(!is_non_empty_string(username)){
        throw new ApiError(400,"A channel username is required.");
    }
    if (!req.user?._id || !mongoose.isValidObjectId(req.user._id)) throw new ApiError(401, "Your session is invalid or has expired.");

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
        throw new ApiError(404,"Channel not found.");
    }

    res.status(200).json(new ApiResponse(200,channel[0],`Channel found successfully`));

})

const get_watch_history=async_handler(async(req,res)=>{
    if (!req.user?._id || !mongoose.isValidObjectId(req.user._id)) throw new ApiError(401, "Your session is invalid or has expired.");
    const history=await User.aggregate([
        {
            $match:{
                _id:new mongoose.Types.ObjectId(req.user._id)
            }
        },
        {
            $lookup:{
                from:"videos",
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
        
            res.status(200).json(new ApiResponse(200,history[0]?.vidoes || [],"Watch history retrieved successfully."))
})

const add_video_to_history=async_handler(async(req,res)=>{
    const {video_id}=req.params;
    if(!is_non_empty_string(video_id) || !mongoose.isValidObjectId(video_id)){
        throw new ApiError(400,"Please provide a valid video ID.");
    }
    if (!req.user?._id || !mongoose.isValidObjectId(req.user._id)) throw new ApiError(401, "Your session is invalid or has expired.");
    const video=await Video.findById(video_id);
    if(!video){
        throw new ApiError(404,"Video not found.");
    }
    const response=await User.findByIdAndUpdate(req.user?._id,
        {
            $push:{
                watch_history:video?._id
            }
        }
    )
    if(!response){
        throw new ApiError(404,"User account not found.");
    }
    
            res.status(200).json(new ApiResponse(200,{},"watch history updated successfully"))
})

export  {register_user, login_user,logout_user,Refresh_Access_Token,change_password,get_loggedin_user,update_user_profile,update_user_avatar,update_user_profile_image,get_channel_profile,get_watch_history,add_video_to_history};
