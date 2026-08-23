import {Subscription} from "../models/subscription.model.js"
import async_handler from "../utilis/async_handler.js"
import mongoose from "mongoose";
import ApiError from "../utilis/api_error.js";
import ApiResponse from "../utilis/api_response.js";
import { User } from "../models/user.model.js";
import { require_authenticated_user, require_object_id } from "../utilis/validation.js";
const toggleSubscription = async_handler(async(req,res)=>{

   const {channel_id}=req.params;
    require_object_id(channel_id, "channel ID");
    require_authenticated_user(req);
   const find_channel=await User.findById(channel_id);

      if (!find_channel) {
        throw new ApiError(404,"Channel not found");
    }

    if(channel_id == req.user?._id ){
        throw new ApiError(404,`Cannot Subscribe To Yourself`);
    }

    const find_subscription=await Subscription.findOne(
        {
            channel:new mongoose.Types.ObjectId(channel_id),
            subscribers:new mongoose.Types.ObjectId(req.user?._id)
        }
    )
    
    

    if(find_subscription){
        const response=await Subscription.findByIdAndDelete(find_subscription._id);
       
        if(!response){
            throw new ApiError(404,`Subscription failed to be toggled`);
        }

            return res.status(200).json(new ApiResponse(200,{subscribed:false},`Subscription toggled successfully`));
        
    }else{
        const response=await Subscription.create({
            subscribers:req.user?._id,
            channel:channel_id
        })
         if(!response){
            throw new ApiError(404,`Subscription failed to be toggled`);
        }

            return res.status(200).json(new ApiResponse(200,{subscribed:true,response},`Subscription toggled successfully`));
        
    }
return;
})

const getUserChannelSubscribers=async_handler(async(req,res)=>{
    const {channel_id}=req.params;
    require_object_id(channel_id, "channel ID");
    const response=await Subscription.find(
        {
            channel:new mongoose.Types.ObjectId(channel_id)
        }
    )
    if(!response){
        throw new ApiError(404, `Cannot get Subscribers`)
    }

    res.status(200).json(new ApiResponse(200,response,`Subscribers Fetched Successfully`));
})


const getSubscribedChannels=async_handler(async(req,res)=>{     
    require_authenticated_user(req);
    const response=await Subscription.find(
        {
            subscribers:new mongoose.Types.ObjectId(req.user?._id)
        }
    )
    if(!response){
        throw new ApiError(404, `Cannot get the channel list`)
    }

    res.status(200).json(new ApiResponse(200,response,`Subscribed Channels Fetched Successfully`));
})



export {getUserChannelSubscribers,getSubscribedChannels,toggleSubscription}