#include <jni.h>
#include <string>
#include <vector>
#include <fstream>
#include <sstream>
#include <iomanip>
#include <filesystem>
#include <algorithm>
#include <cctype>
#include <cstdint>
#include <chrono>

extern "C" uint64_t palchip_rust_checksum(const uint8_t* data, size_t len);
extern "C" uint64_t palchip_rust_checksum_update(uint64_t state, const uint8_t* data, size_t len);
namespace fs = std::filesystem;

static std::string jstr(JNIEnv* env, jstring value) {
    if (!value) return {};
    const char* chars = env->GetStringUTFChars(value, nullptr);
    std::string result(chars ? chars : "");
    if (chars) env->ReleaseStringUTFChars(value, chars);
    return result;
}
static std::string safeName(std::string name) {
    for (char& c : name) if (!(std::isalnum(static_cast<unsigned char>(c)) || c == '.' || c == '_' || c == '-')) c = '_';
    if (name.empty() || name == "." || name == "..") name = "archive.bin";
    if (name.size() > 120) name.resize(120);
    return name;
}
static std::string hex64(uint64_t n) { std::ostringstream s; s << std::hex << std::setw(16) << std::setfill('0') << n; return s.str(); }
static fs::path rootPath(const std::string& root) { fs::path p(root); fs::create_directories(p / "objects"); return p; }
static fs::path indexPath(const std::string& root) { return rootPath(root) / "index.tsv"; }
struct Entry { std::string id, name; uint64_t size, checksum; };
static std::vector<Entry> readIndex(const std::string& root) {
    std::vector<Entry> entries; std::ifstream in(indexPath(root)); std::string line;
    while (std::getline(in, line)) { std::istringstream ss(line); Entry e{}; std::string size, sum;
        if (std::getline(ss,e.id,'\t') && std::getline(ss,e.name,'\t') && std::getline(ss,size,'\t') && std::getline(ss,sum,'\t')) {
            try { e.size=std::stoull(size); e.checksum=std::stoull(sum,nullptr,16); entries.push_back(e); } catch (...) {}
        }
    } return entries;
}
static bool writeIndex(const std::string& root, const std::vector<Entry>& entries) {
    fs::path tmp = indexPath(root); tmp += ".tmp"; std::ofstream out(tmp, std::ios::trunc); if (!out) return false;
    for (const auto& e: entries) out << e.id << '\t' << e.name << '\t' << e.size << '\t' << std::hex << e.checksum << std::dec << '\n';
    out.close(); if (!out) return false; std::error_code ec; fs::rename(tmp,indexPath(root),ec); if (ec) { fs::remove(indexPath(root),ec); ec.clear(); fs::rename(tmp,indexPath(root),ec); } return !ec;
}
extern "C" JNIEXPORT jstring JNICALL Java_com_palchip_app_ChipNative_nativeVersion(JNIEnv* env,jobject) { return env->NewStringUTF("PAL CHIP ENGINE 0.2.0 | C++17 + Rust"); }
extern "C" JNIEXPORT jboolean JNICALL Java_com_palchip_app_ChipNative_nativeInitialize(JNIEnv* env,jobject,jstring root) { try { rootPath(jstr(env,root)); indexPath(jstr(env,root)); return JNI_TRUE; } catch (...) { return JNI_FALSE; } }
extern "C" JNIEXPORT jstring JNICALL Java_com_palchip_app_ChipNative_nativeStore(JNIEnv* env,jobject,jstring root,jstring name,jbyteArray bytes) {
    try { std::string r=jstr(env,root), n=safeName(jstr(env,name)); jsize len=env->GetArrayLength(bytes); std::vector<uint8_t> data(static_cast<size_t>(len)); if(len) env->GetByteArrayRegion(bytes,0,len,reinterpret_cast<jbyte*>(data.data()));
        uint64_t sum=palchip_rust_checksum(data.data(),data.size()); std::string id=hex64(sum)+"-"+std::to_string(len); fs::path dest=rootPath(r)/"objects"/(id+".pcv");
        fs::path tmp=dest; tmp += ".tmp"; { std::ofstream out(tmp,std::ios::binary|std::ios::trunc); if(!out) return env->NewStringUTF(""); if(len) out.write(reinterpret_cast<const char*>(data.data()),len); if(!out) return env->NewStringUTF(""); }
        std::error_code ec; fs::rename(tmp,dest,ec); if(ec && !fs::exists(dest)) return env->NewStringUTF("");
        auto entries=readIndex(r); auto it=std::find_if(entries.begin(),entries.end(),[&](const Entry& e){return e.id==id;}); Entry e{id,n,static_cast<uint64_t>(len),sum}; if(it==entries.end()) entries.push_back(e); else *it=e;
        if(!writeIndex(r,entries)) return env->NewStringUTF("");
        return env->NewStringUTF(id.c_str());
    } catch (...) { return env->NewStringUTF(""); }
}
extern "C" JNIEXPORT jstring JNICALL Java_com_palchip_app_ChipNative_nativeList(JNIEnv* env,jobject,jstring root) {
    try { auto entries=readIndex(jstr(env,root)); std::ostringstream out; out << '['; bool first=true;
        for(const auto& e:entries) { if(!first) out << ','; first=false; out << "{\"id\":\"" << e.id << "\",\"name\":\"";
            for(char c:e.name) { if(c=='\\'||c=='\"') out << '\\'; if(static_cast<unsigned char>(c)>=32) out << c; }
            out << "\",\"size\":" << e.size << '}'; }
        out << ']'; return env->NewStringUTF(out.str().c_str());
    } catch (...) { return env->NewStringUTF("[]"); }
}
extern "C" JNIEXPORT jbyteArray JNICALL Java_com_palchip_app_ChipNative_nativeRead(JNIEnv* env,jobject,jstring root,jstring idValue) {
    try { std::string r=jstr(env,root), id=jstr(env,idValue); auto entries=readIndex(r); auto it=std::find_if(entries.begin(),entries.end(),[&](const Entry& e){return e.id==id;}); if(it==entries.end()) return nullptr;
        std::ifstream in(rootPath(r)/"objects"/(id+".pcv"),std::ios::binary); if(!in) return nullptr; std::vector<uint8_t> data((std::istreambuf_iterator<char>(in)),{});
        if(data.size()!=it->size || palchip_rust_checksum(data.data(),data.size())!=it->checksum) return nullptr;
        jbyteArray result=env->NewByteArray(static_cast<jsize>(data.size())); if(result && !data.empty()) env->SetByteArrayRegion(result,0,static_cast<jsize>(data.size()),reinterpret_cast<const jbyte*>(data.data())); return result;
    } catch (...) { return nullptr; }
}
extern "C" JNIEXPORT jboolean JNICALL Java_com_palchip_app_ChipNative_nativeDelete(JNIEnv* env,jobject,jstring root,jstring idValue) {
    try { std::string r=jstr(env,root), id=jstr(env,idValue); auto entries=readIndex(r); auto old=entries.size(); entries.erase(std::remove_if(entries.begin(),entries.end(),[&](const Entry& e){return e.id==id;}),entries.end()); if(old==entries.size()) return JNI_FALSE; std::error_code ec; fs::remove(rootPath(r)/"objects"/(id+".pcv"),ec); return writeIndex(r,entries)?JNI_TRUE:JNI_FALSE; } catch (...) { return JNI_FALSE; }
}
extern "C" JNIEXPORT jlongArray JNICALL Java_com_palchip_app_ChipNative_nativeStats(JNIEnv* env,jobject,jstring root) {
    try { std::string r=jstr(env,root); auto entries=readIndex(r); uint64_t used=0; for(auto&e:entries) used+=e.size; auto space=fs::space(rootPath(r)); jlong values[3]={static_cast<jlong>(used),static_cast<jlong>(space.available),static_cast<jlong>(entries.size())}; jlongArray a=env->NewLongArray(3); env->SetLongArrayRegion(a,0,3,values); return a; } catch (...) { jlong values[3]={0,0,0}; jlongArray a=env->NewLongArray(3); env->SetLongArrayRegion(a,0,3,values); return a; }
}

extern "C" JNIEXPORT jstring JNICALL Java_com_palchip_app_ChipNative_nativeStoreFile(JNIEnv* env,jobject,jstring rootValue,jstring nameValue,jstring sourceValue) {
    try {
        std::string root=jstr(env,rootValue), name=safeName(jstr(env,nameValue)), source=jstr(env,sourceValue);
        fs::path base=rootPath(root)/"objects"; fs::path temp=base/("incoming-"+std::to_string(std::chrono::steady_clock::now().time_since_epoch().count())+".tmp");
        std::ifstream in(source,std::ios::binary); std::ofstream out(temp,std::ios::binary|std::ios::trunc); if(!in||!out) return env->NewStringUTF("");
        uint64_t hash=0xcbf29ce484222325ULL, size=0; std::vector<uint8_t> buffer(1024*1024);
        while(in) { in.read(reinterpret_cast<char*>(buffer.data()),buffer.size()); auto count=static_cast<size_t>(in.gcount()); if(count){ out.write(reinterpret_cast<const char*>(buffer.data()),count); hash=palchip_rust_checksum_update(hash,buffer.data(),count); size+=count; } }
        out.close(); if(!in.eof() || !out) { std::error_code ec; fs::remove(temp,ec); return env->NewStringUTF(""); }
        std::string id=hex64(hash)+"-"+std::to_string(size); fs::path dest=base/(id+".pcv"); std::error_code ec;
        if(fs::exists(dest)) fs::remove(temp,ec); else { fs::rename(temp,dest,ec); if(ec) { fs::remove(temp,ec); return env->NewStringUTF(""); } }
        auto entries=readIndex(root); auto it=std::find_if(entries.begin(),entries.end(),[&](const Entry& e){return e.id==id;}); Entry e{id,name,size,hash}; if(it==entries.end()) entries.push_back(e); else *it=e;
        if(!writeIndex(root,entries)) return env->NewStringUTF("");
        return env->NewStringUTF(id.c_str());
    } catch (...) { return env->NewStringUTF(""); }
}
extern "C" JNIEXPORT jboolean JNICALL Java_com_palchip_app_ChipNative_nativeExportFile(JNIEnv* env,jobject,jstring rootValue,jstring idValue,jstring destinationValue) {
    try {
        std::string root=jstr(env,rootValue), id=jstr(env,idValue), destination=jstr(env,destinationValue); auto entries=readIndex(root);
        auto it=std::find_if(entries.begin(),entries.end(),[&](const Entry& e){return e.id==id;}); if(it==entries.end()) return JNI_FALSE;
        std::ifstream in(rootPath(root)/"objects"/(id+".pcv"),std::ios::binary); fs::path dest(destination), temp=dest; temp += ".palchip-tmp";
        std::ofstream out(temp,std::ios::binary|std::ios::trunc); if(!in||!out) return JNI_FALSE;
        uint64_t hash=0xcbf29ce484222325ULL,size=0; std::vector<uint8_t> buffer(1024*1024);
        while(in) { in.read(reinterpret_cast<char*>(buffer.data()),buffer.size()); auto count=static_cast<size_t>(in.gcount()); if(count){out.write(reinterpret_cast<const char*>(buffer.data()),count);hash=palchip_rust_checksum_update(hash,buffer.data(),count);size+=count;} }
        out.close(); if(!in.eof()||!out||size!=it->size||hash!=it->checksum){std::error_code ec;fs::remove(temp,ec);return JNI_FALSE;}
        std::error_code ec; fs::rename(temp,dest,ec); if(ec){fs::remove(dest,ec);ec.clear();fs::rename(temp,dest,ec);} return ec?JNI_FALSE:JNI_TRUE;
    } catch (...) { return JNI_FALSE; }
}
