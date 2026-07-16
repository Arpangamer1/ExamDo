import React, { useState } from 'react';
import { Upload, X, ImageIcon, Loader2 } from 'lucide-react';
import { supabase } from '../utils/supabase';
import { useToast } from '../context/ToastContext';

export default function ImageUpload({ onUploadComplete, initialPath = '', label = 'Upload Image' }) {
  const [uploading, setUploading] = useState(false);
  const [imagePath, setImagePath] = useState(initialPath);
  const [previewUrl, setPreviewUrl] = useState(
    initialPath ? supabase.storage.from('exam-images').getPublicUrl(initialPath).data.publicUrl : ''
  );
  const { showToast } = useToast();

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate type
    if (!file.type.startsWith('image/')) {
      showToast('Please upload an image file.', 'error');
      return;
    }

    // Validate size (limit to 5MB for free tier safety)
    if (file.size > 5 * 1024 * 1024) {
      showToast('Image size must be less than 5MB.', 'error');
      return;
    }

    try {
      setUploading(true);
      const fileExt = file.name.split('.').pop();
      const fileName = `${Math.random().toString(36).substring(2, 15)}_${Date.now()}.${fileExt}`;
      const filePath = `questions/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('exam-images')
        .upload(filePath, file, { cacheControl: '3600', upsert: true });

      if (uploadError) throw uploadError;

      const { data } = supabase.storage.from('exam-images').getPublicUrl(filePath);

      setImagePath(filePath);
      setPreviewUrl(data.publicUrl);
      onUploadComplete(filePath);
      showToast('Image uploaded successfully.', 'success');
    } catch (error) {
      console.error('Error uploading image:', error);
      showToast(error.message || 'Failed to upload image.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleRemove = async () => {
    if (!imagePath) return;

    try {
      setUploading(true);
      
      // Attempt to delete it from Storage (not strictly required if we just remove reference, but cleaner)
      const { error } = await supabase.storage.from('exam-images').remove([imagePath]);
      if (error) console.warn('Could not delete storage file:', error);

      setImagePath('');
      setPreviewUrl('');
      onUploadComplete('');
      showToast('Image removed.', 'success');
    } catch (error) {
      console.error('Error removing image:', error);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      {previewUrl ? (
        <div className="relative group w-full max-w-xs rounded-2xl overflow-hidden border border-gray-200 bg-gray-50 flex items-center justify-center p-2">
          <img src={previewUrl} alt="Preview" className="max-h-40 rounded-xl object-contain" />
          <button
            type="button"
            onClick={handleRemove}
            disabled={uploading}
            className="absolute top-2 right-2 p-1.5 bg-black/60 hover:bg-black/80 text-white rounded-full transition-all opacity-100 md:opacity-0 md:group-hover:opacity-100 focus:opacity-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <label className="flex flex-col items-center justify-center w-full max-w-xs h-32 border-2 border-dashed border-gray-200 rounded-3xl hover:border-indigo-400 hover:bg-indigo-50/20 cursor-pointer transition-all duration-200 group">
          <div className="flex flex-col items-center justify-center pt-5 pb-6">
            {uploading ? (
              <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
            ) : (
              <>
                <Upload className="w-8 h-8 text-gray-400 group-hover:text-indigo-500 transition-colors mb-2" />
                <p className="text-xs font-semibold text-gray-500 group-hover:text-indigo-600 transition-colors">
                  {label}
                </p>
                <p className="text-[10px] text-gray-400 mt-1">PNG, JPG up to 5MB</p>
              </>
            )}
          </div>
          <input
            type="file"
            className="hidden"
            accept="image/*"
            onChange={handleFileChange}
            disabled={uploading}
          />
        </label>
      )}
    </div>
  );
}
