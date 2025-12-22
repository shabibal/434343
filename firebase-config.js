// firebase-config.js
// التهيئة الكاملة لـ Firebase

// إعدادات Firebase الخاصة بك
const firebaseConfig = {
    apiKey: "AIzaSyA6ZWgZplkSvwRFp8RSZymbsddqy7z370w",
    authDomain: "webaidea-2.firebaseapp.com",
    projectId: "webaidea-2",
    storageBucket: "webaidea-2.firebasestorage.app",
    messagingSenderId: "458079898672",
    appId: "1:458079898672:web:567f77a38500c2167571f5",
    measurementId: "G-ER4MEZ5K28"
};

// تهيئة Firebase
let app;
let auth;
let db;
let storage;
let analytics;
let googleProvider;

try {
    // التحقق إذا كان Firebase مثبت
    if (typeof firebase !== 'undefined') {
        app = firebase.initializeApp(firebaseConfig);
        analytics = firebase.analytics();
        auth = firebase.auth();
        db = firebase.firestore();
        storage = firebase.storage();
        googleProvider = new firebase.auth.GoogleAuthProvider();
        
        console.log("✅ Firebase initialized successfully!");
        
        // مراقبة حالة المصادقة
        monitorAuthState();
        
    } else {
        console.error("❌ Firebase SDK غير محمل!");
    }
} catch (error) {
    console.error("❌ خطأ في تهيئة Firebase:", error);
}

// دالة مراقبة حالة تسجيل الدخول
function monitorAuthState() {
    if (auth) {
        auth.onAuthStateChanged(async (user) => {
            if (user) {
                console.log("👤 تم تسجيل دخول المستخدم:", user.email);
                await handleUserLogin(user);
            } else {
                console.log("👋 تم تسجيل خروج المستخدم");
                handleUserLogout();
            }
        });
    }
}

// دالة تسجيل الدخول بـ Google
async function signInWithGoogle() {
    try {
        showNotification('🔄 جارٍ تسجيل الدخول بحساب Google...', 'info');
        
        const result = await auth.signInWithPopup(googleProvider);
        const user = result.user;
        
        // حفظ معلومات المستخدم في Firestore
        await saveUserToFirestore(user);
        
        showNotification('✅ تم تسجيل الدخول بنجاح!', 'success');
        
        // تحديث الواجهة
        updateUI();
        
    } catch (error) {
        console.error("❌ خطأ في تسجيل الدخول بـ Google:", error);
        showNotification('❌ فشل تسجيل الدخول', 'error');
    }
}

// دالة حفظ المستخدم في Firestore
async function saveUserToFirestore(user) {
    try {
        const userRef = db.collection('users').doc(user.uid);
        const userDoc = await userRef.get();
        
        if (!userDoc.exists) {
            // إنشاء مستخدم جديد
            await userRef.set({
                uid: user.uid,
                email: user.email,
                name: user.displayName || user.email.split('@')[0],
                photoURL: user.photoURL || '',
                type: 'user', // المستخدم العادي
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                lastLogin: firebase.firestore.FieldValue.serverTimestamp()
            });
            
            console.log("📝 تم إنشاء مستخدم جديد في Firestore");
        } else {
            // تحديث آخر تسجيل دخول
            await userRef.update({
                lastLogin: firebase.firestore.FieldValue.serverTimestamp()
            });
        }
    } catch (error) {
        console.error("❌ خطأ في حفظ المستخدم:", error);
    }
}

// دالة تسجيل الدخول العادي
async function signInWithEmail(email, password) {
    try {
        showNotification('🔄 جارٍ تسجيل الدخول...', 'info');
        
        const result = await auth.signInWithEmailAndPassword(email, password);
        const user = result.user;
        
        showNotification('✅ تم تسجيل الدخول بنجاح!', 'success');
        return user;
        
    } catch (error) {
        console.error("❌ خطأ في تسجيل الدخول:", error);
        
        let errorMessage = 'خطأ في تسجيل الدخول';
        if (error.code === 'auth/user-not-found') {
            errorMessage = 'المستخدم غير موجود';
        } else if (error.code === 'auth/wrong-password') {
            errorMessage = 'كلمة المرور غير صحيحة';
        } else if (error.code === 'auth/invalid-email') {
            errorMessage = 'البريد الإلكتروني غير صالح';
        }
        
        showNotification(`❌ ${errorMessage}`, 'error');
        throw error;
    }
}

// دالة إنشاء حساب جديد
async function signUpWithEmail(email, password, name) {
    try {
        showNotification('🔄 جارٍ إنشاء الحساب...', 'info');
        
        const result = await auth.createUserWithEmailAndPassword(email, password);
        const user = result.user;
        
        // تحديث اسم المستخدم
        await user.updateProfile({
            displayName: name
        });
        
        // حفظ في Firestore
        await saveUserToFirestore(user);
        
        showNotification('✅ تم إنشاء الحساب بنجاح!', 'success');
        return user;
        
    } catch (error) {
        console.error("❌ خطأ في إنشاء الحساب:", error);
        
        let errorMessage = 'خطأ في إنشاء الحساب';
        if (error.code === 'auth/email-already-in-use') {
            errorMessage = 'البريد الإلكتروني مستخدم بالفعل';
        } else if (error.code === 'auth/weak-password') {
            errorMessage = 'كلمة المرور ضعيفة';
        } else if (error.code === 'auth/invalid-email') {
            errorMessage = 'البريد الإلكتروني غير صالح';
        }
        
        showNotification(`❌ ${errorMessage}`, 'error');
        throw error;
    }
}

// دالة تسجيل الخروج
async function signOut() {
    try {
        await auth.signOut();
        showNotification('✅ تم تسجيل الخروج بنجاح', 'success');
    } catch (error) {
        console.error("❌ خطأ في تسجيل الخروج:", error);
        showNotification('❌ فشل تسجيل الخروج', 'error');
    }
}

// دالة التعامل مع تسجيل الدخول
async function handleUserLogin(user) {
    try {
        // الحصول على بيانات المستخدم من Firestore
        const userDoc = await db.collection('users').doc(user.uid).get();
        
        if (userDoc.exists) {
            const userData = userDoc.data();
            
            // حفظ في localStorage للوصول السريع
            localStorage.setItem('currentUser', JSON.stringify({
                uid: user.uid,
                email: user.email,
                name: userData.name || user.displayName,
                type: userData.type || 'user',
                photoURL: userData.photoURL || ''
            }));
            
            // تحديث المتغيرات العالمية
            window.currentUser = userData;
            window.isAdminLoggedIn = userData.type === 'admin';
            window.isMerchantLoggedIn = userData.type === 'merchant';
            
            // تحديث الواجهة
            updateUI();
            
            console.log("🔄 تم تحميل بيانات المستخدم:", userData);
        }
    } catch (error) {
        console.error("❌ خطأ في تحميل بيانات المستخدم:", error);
    }
}

// دالة التعامل مع تسجيل الخروج
function handleUserLogout() {
    // مسح البيانات
    localStorage.removeItem('currentUser');
    window.currentUser = null;
    window.isAdminLoggedIn = false;
    window.isMerchantLoggedIn = false;
    
    // تحديث الواجهة
    updateUI();
    
    // إخفاء لوحات التحكم
    document.getElementById('adminPanel').style.display = 'none';
    document.getElementById('merchantPanel').style.display = 'none';
    
    // إظهار الموقع الرئيسي
    showMainSite();
}

// دالة تحديث الواجهة
function updateUI() {
    const currentUser = JSON.parse(localStorage.getItem('currentUser') || 'null');
    
    const loginBtn = document.querySelector('.login-btn');
    const adminBtn = document.getElementById('adminDashboardBtn');
    const merchantBtn = document.getElementById('merchantPanelBtn');
    const logoutBtn = document.getElementById('logoutBtn');
    const userInfo = document.getElementById('userInfo');
    
    if (currentUser) {
        // إخفاء زر تسجيل الدخول
        if (loginBtn) loginBtn.style.display = 'none';
        
        // إظهار أزرار لوحة التحكم حسب الصلاحيات
        if (adminBtn) {
            adminBtn.style.display = currentUser.type === 'admin' ? 'flex' : 'none';
        }
        
        if (merchantBtn) {
            merchantBtn.style.display = currentUser.type === 'merchant' ? 'flex' : 'none';
        }
        
        // إظهار زر تسجيل الخروج
        if (logoutBtn) logoutBtn.style.display = 'flex';
        
        // إظهار معلومات المستخدم
        if (userInfo) {
            userInfo.innerHTML = `
                <div style="display: flex; align-items: center; gap: 10px;">
                    ${currentUser.photoURL ? 
                        `<img src="${currentUser.photoURL}" style="width: 30px; height: 30px; border-radius: 50%;">` : 
                        `<i class="fas fa-user-circle" style="font-size: 1.2rem;"></i>`
                    }
                    <span>${currentUser.name}</span>
                </div>
            `;
            userInfo.style.display = 'flex';
        }
        
    } else {
        // إظهار زر تسجيل الدخول
        if (loginBtn) loginBtn.style.display = 'flex';
        
        // إخفاء الأزرار الأخرى
        if (adminBtn) adminBtn.style.display = 'none';
        if (merchantBtn) merchantBtn.style.display = 'none';
        if (logoutBtn) logoutBtn.style.display = 'none';
        if (userInfo) userInfo.style.display = 'none';
    }
}

// دالة إظهار الإشعارات
function showNotification(message, type = 'info') {
    // كود الإشعارات الموجود لديك
    console.log(`${type.toUpperCase()}: ${message}`);
    
    // يمكنك استخدام الكود الموجود لديك
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.innerHTML = `
        <span>${message}</span>
        <button onclick="this.parentElement.remove()">&times;</button>
    `;
    
    // إضافة الأنماط
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: ${type === 'error' ? '#dc3545' : type === 'success' ? '#28a745' : type === 'warning' ? '#ffc107' : '#17a2b8'};
        color: white;
        padding: 12px 20px;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        z-index: 9999;
        display: flex;
        align-items: center;
        justify-content: space-between;
        min-width: 300px;
        max-width: 500px;
        animation: slideIn 0.3s ease-out;
    `;
    
    document.body.appendChild(notification);
    
    // إزالة الإشعار بعد 5 ثواني
    setTimeout(() => {
        if (notification.parentNode) {
            notification.remove();
        }
    }, 5000);
}

// تصدير الدوال للاستخدام العام
window.firebaseAuth = {
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    signOut,
    updateUI,
    getCurrentUser: () => JSON.parse(localStorage.getItem('currentUser') || 'null'),
    isAuthenticated: () => !!localStorage.getItem('currentUser')
};

console.log("🚀 نظام Firebase جاهز للاستخدام!");