import {v2 as cloudinary } from "cloudinary"
import fs from "fs"
import ApiError from "./api_error.js";

cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME, 
        api_key: process.env.CLOUDINARY_API_KEY, 
        api_secret: process.env.CLOUDINARY_API_SECRET
})

const upload_image = async (image)=>{
    try{
        if(!image){
            return null;
        }else{
            const upload=await cloudinary.uploader.upload(image, {resource_type:"auto"});
            remove_local_file(image);
            return upload;
        }
    }catch(error){
        remove_local_file(image);
        return null;
    }
}

const remove_local_file = (file_path) => {
    if (!file_path || !fs.existsSync(file_path)) return;

    try {
        fs.unlinkSync(file_path);
    } catch (error) {
        console.error(`Unable to remove local file: ${file_path}`, error);
    }
};

const extract_id = async(url)=>{
    if (!url || typeof url !== "string") return null;
    try {
        let dot_splitted= await url.split('.');
        const size_dot_splitted=dot_splitted.length;
        const temp=dot_splitted[size_dot_splitted-2];
        const slash_splitted=await temp.split('/');
        const size_slash_splitted=slash_splitted.length;
        return slash_splitted[size_slash_splitted-1];
    } catch (error) {
        console.log(`ID could not be extracted`);
    }
}

const delete_image = async(public_id,type='image')=>{
    try{
        const response=await cloudinary.uploader.destroy(public_id,{resource_type:type});
        return response;
    }catch(error){
        throw new ApiError(502,"Unable to remove the image from Cloudinary.");
    }
}


export  {upload_image,delete_image,extract_id,remove_local_file};