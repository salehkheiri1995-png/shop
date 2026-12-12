"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { quickUpdateSellerInventory } from "@/app/seller/actions";
import { useToast } from "@/components/toast-provider";
import { BoxIcon } from "@/components/icons";

export type SellerInventoryProduct = {
  id: string;
  name: string;
  slug: string;
  sku: string | null;
  price: number;
  salePrice: number | null;
  stock: number;
  lowStockThreshold: number;
  active: boolean;
  image: string | null;
};

export default function SellerInventoryRow({ product }: { product: SellerInventoryProduct }) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, start] = useTransition();

  const [price, setPrice] = useState(String(product.price));
  const [salePrice, setSalePrice] = useState(product.salePrice ? String(product.salePrice) : "");
  const [stock, setStock] = useState(String(product.stock));
  const [active, setActive] = useState(product.active);

  const dirty =
    Number(price) !== product.price ||
    (salePrice.trim() ? Number(salePrice) : null) !== product.salePrice ||
    Number(stock) !== product.stock ||
    active !== product.active;

  const save = () => {
    start(async () => {
      const res = await quickUpdateSellerInventory(product.id, {
        price: Math.round(Number(price) || 0),
        salePrice: salePrice.trim() ? Math.round(Number(salePrice)) : null,
        stock: Math.round(Number(stock) || 0),
        active,
      });
      if (res?.error) toast(res.error, "error");
      else {
        toast(`موجودی و قیمت «${product.name}» ذخیره شد`, "success");
        router.refresh();
      }
    });
  };

  return (
    <tr className="hover:bg-slate-50/70">
      <td className="p-3.5">
        <div className="flex items-center gap-3 min-w-[200px]">
          <div className="relative w-11 h-11 rounded-xl bg-slate-100 overflow-hidden shrink-0">
            {product.image ? (
              <Image src={product.image} alt={product.name} fill sizes="44px" className="object-cover" />
            ) : (
              <BoxIcon className="w-5 h-5 text-slate-400 m-3" />
            )}
          </div>
          <div className="min-w-0">
            <Link
              href={`/seller/products/${product.id}/edit`}
              className="font-bold text-slate-900 hover:text-emerald-600 line-clamp-1"
            >
              {product.name}
            </Link>
            {product.sku && (
              <div className="text-[10px] text-slate-400 font-mono" dir="ltr">
                {product.sku}
              </div>
            )}
          </div>
        </div>
      </td>
      <td className="p-3.5">
        <input
          type="number"
          min={1000}
          dir="ltr"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          className="w-28 h-9 px-2.5 rounded-xl border border-slate-200 text-xs font-bold text-left"
        />
      </td>
      <td className="p-3.5">
        <input
          type="number"
          min={0}
          dir="ltr"
          placeholder="ندارد"
          value={salePrice}
          onChange={(e) => setSalePrice(e.target.value)}
          className="w-28 h-9 px-2.5 rounded-xl border border-slate-200 text-xs text-left"
        />
      </td>
      <td className="p-3.5">
        <input
          type="number"
          min={0}
          dir="ltr"
          value={stock}
          onChange={(e) => setStock(e.target.value)}
          className={`w-20 h-9 px-2.5 rounded-xl border text-xs font-black text-center ${
            Number(stock) === 0
              ? "border-rose-300 bg-rose-50 text-rose-700"
              : Number(stock) <= product.lowStockThreshold
              ? "border-amber-300 bg-amber-50 text-amber-800"
              : "border-slate-200 text-slate-900"
          }`}
        />
      </td>
      <td className="p-3.5 text-center">
        <input
          type="checkbox"
          checked={active}
          onChange={(e) => setActive(e.target.checked)}
          className="w-4 h-4 rounded accent-emerald-600 cursor-pointer"
        />
      </td>
      <td className="p-3.5 text-left">
        <button
          type="button"
          disabled={pending || !dirty}
          onClick={save}
          className={`h-8 px-3 rounded-xl text-xs font-bold transition ${
            dirty
              ? "bg-emerald-600 hover:bg-emerald-700 text-white"
              : "bg-slate-100 text-slate-400 cursor-not-allowed"
          }`}
        >
          {pending ? "..." : "ذخیره"}
        </button>
      </td>
    </tr>
  );
}
