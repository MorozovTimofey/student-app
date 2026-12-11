import { supabase } from "@/lib/supabase";
import * as DocumentPicker from "expo-document-picker";
import { Linking } from "react-native";

export type PickedFile = {
  uri: string;
  name: string;
  mimeType: string;
};

// Открыть окно выбора файла. null — если пользователь передумал.
// type — какие файлы показывать, например "image/*" для аватара
export async function pickFile(type?: string | string[]): Promise<PickedFile | null> {
  const result = await DocumentPicker.getDocumentAsync({
    copyToCacheDirectory: true,
    type: type ?? "*/*",
  });
  if (result.canceled) return null;
  const asset = result.assets[0];
  return {
    uri: asset.uri,
    name: asset.name,
    mimeType: asset.mimeType ?? "application/octet-stream",
  };
}

// Путь в хранилище: папка + время + расширение. Например: submissions/5/abc/1733200000.pdf
export function makeFilePath(folder: string, fileName: string) {
  const ext = fileName.includes(".") ? fileName.split(".").pop() : "bin";
  return `${folder}/${Date.now()}.${ext}`;
}

// Загрузить файл в хранилище
export async function uploadFile(path: string, file: PickedFile) {
  const response = await fetch(file.uri);
  const body = await response.arrayBuffer();
  const { error } = await supabase.storage
    .from("files")
    .upload(path, body, { contentType: file.mimeType });
  if (error) throw error;
}

// Открыть файл: временная ссылка на 60 секунд
export async function openFile(path: string) {
  const { data, error } = await supabase.storage
    .from("files")
    .createSignedUrl(path, 60);
  if (error) throw error;
  await Linking.openURL(data.signedUrl);
}
