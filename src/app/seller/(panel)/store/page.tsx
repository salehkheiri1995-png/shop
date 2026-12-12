import { requireSeller } from "@/lib/auth";
import VendorStoreForm from "@/components/vendor-store-form";

export const dynamic = "force-dynamic";

export default async function SellerStoreSettingsPage() {
  const { user, vendor } = await requireSeller();

  return (
    <div className="space-y-5 max-w-4xl">
      <div>
        <h1 className="text-xl font-black text-slate-900">تنظیمات و ظاهر فروشگاه اختصاصی من</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          نام، آدرس، لوگو، بنر کاور، رنگ برند و شماره شبای فروشگاه خود را اینجا مدیریت کنید
        </p>
      </div>
      <VendorStoreForm mode="edit" initial={vendor} defaultOwnerName={user.name} />
    </div>
  );
}
