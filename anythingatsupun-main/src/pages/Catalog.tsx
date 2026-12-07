import {OptimizedImage} from '../components/OptimizedImage';
import {useQuery,useQueries} from '@tanstack/react-query';
import {ProductSkeletons} from '../components/ProductSkeletons';
import {useDebouncedValue} from '../services/useDebouncedValue';
import {
  ChevronLeft,
  ChevronRight,
  Filter,
  Grid3X3,
  Home,
  List,
  RotateCcw,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { storefrontCategories, type Product } from "../data/catalog";
import { ProductCard } from "../components/ProductCard";
import { CategoryNavigation } from "../components/catalog/CategoryNavigation";

import {productPageOptions,fetchCatalogFacets} from "../services/productService";
import {useStore} from "../context/StoreContext";

type SortOption = "default" | "low" | "high" | "rating" | "newest";
type ViewOption = "grid" | "list";
const pageSize = 9;
const shopCollections = [
  {id:"hot-deals",name:"Hot Deals",image:"/assets/perfume.png",matches:(product:Product)=>typeof product.originalPrice==="number"&&product.originalPrice>product.price},
  {id:"top-rated",name:"Top Rated Items",image:"/assets/watch.png",matches:(product:Product)=>product.rating===5},
] as const;

export function Catalog({ search = false }: { search?: boolean }) {
  const {categories:apiCategories,categoriesLoading,categoriesError,reloadCategories}=useStore();
  const categoryTree=useMemo(()=>storefrontCategories(apiCategories),[apiCategories]);
  const {slug}=useParams();const [searchParams,setSearchParams]=useSearchParams();const navigate=useNavigate();
  const query=search?(searchParams.get('q')||'').trim():'';
  const collectionSlug=!search&&!slug?searchParams.get('collection')||'':'';
  const shopCollection=shopCollections.find(item=>item.id===collectionSlug);
  const subcategorySlug=searchParams.get('subcategory')||'';
  const category=categoryTree.find(item=>item.slug===slug);
  const subcategory=category?.children.find(item=>item.slug===subcategorySlug);
  const [brands,setBrands]=useState<string[]>([]);const [sale,setSale]=useState(false);const [stock,setStock]=useState(false);
  const [sort,setSort]=useState<SortOption>('default');const [view,setView]=useState<ViewOption>('grid');
  const [filtersOpen,setFiltersOpen]=useState(false);const [page,setPage]=useState(1);const [priceLimit,setPriceMax]=useState<number|null>(null);
  useEffect(()=>{setBrands([]);setSale(false);setStock(false);setSort('default');setPriceMax(null);setPage(1)},[slug,query,subcategorySlug,collectionSlug]);
  useEffect(()=>{if(!categoriesLoading&&!categoriesError&&slug&&!category)navigate('/shop',{replace:true})},[categoriesLoading,categoriesError,slug,category,navigate]);
  useEffect(()=>{if(category&&subcategorySlug&&!subcategory){const next=new URLSearchParams(searchParams);next.delete('subcategory');setSearchParams(next,{replace:true})}},[category,subcategorySlug,subcategory,searchParams,setSearchParams]);
  useEffect(()=>{if(collectionSlug&&!shopCollection){const next=new URLSearchParams(searchParams);next.delete('collection');setSearchParams(next,{replace:true})}},[collectionSlug,shopCollection,searchParams,setSearchParams]);
  const scope={categorySlug:slug,subcategorySlug,search:query,onSale:collectionSlug==='hot-deals'||undefined,rating:collectionSlug==='top-rated'?5:undefined};
  const stableScope=useDebouncedValue(scope,250);
  const facets=useQuery({queryKey:['catalog-facets',stableScope],queryFn:({signal})=>fetchCatalogFacets(stableScope,signal),enabled:(!search||Boolean(query))&&JSON.stringify(scope)===JSON.stringify(stableScope)});
  const scopeMax=facets.data?.maxPrice||0;const priceMax=priceLimit??scopeMax;
  const availableBrands=facets.data?.brands.map(term=>term.name)||[];
  const brandCounts=new Map(facets.data?.brands.map(term=>[term.name,term.count])||[]);
  const request={...scope,page,perPage:pageSize,onSale:sale||scope.onSale,inStock:stock||undefined,maxPrice:priceLimit??undefined,brandIds:brands.length?facets.data?.brands.filter(term=>brands.includes(term.name)).map(term=>term.id):undefined,orderBy:sort==='low'||sort==='high'?'price' as const:sort==='rating'?'rating' as const:sort==='newest'?'date' as const:'id' as const,order:sort==='high'||sort==='rating'||sort==='newest'?'desc' as const:'asc' as const};
  const debounced=useDebouncedValue(request,250);const waiting=JSON.stringify(request)!==JSON.stringify(debounced);
  const result=useQuery({...productPageOptions(debounced),enabled:(!search||Boolean(query))&&!waiting});
  const products=waiting?[]:result.data?.items||[];const visible=products;const total=waiting?0:result.data?.total||0;
  const productsLoading=waiting||result.isPending;const productsError=result.error?.message;
  const reloadProducts=()=>{void result.refetch();void facets.refetch()};
  const pageCount=result.data?.totalPages||1;const currentPage=page;
  const first=total?(page-1)*pageSize+1:0;const last=Math.min(page*pageSize,total);
  const collectionCounts=useQueries({queries:shopCollections.map(item=>({...productPageOptions({perPage:1,onSale:item.id==='hot-deals'||undefined,rating:item.id==='top-rated'?5:undefined}),enabled:!slug&&!search}))});
  const title=search?'Search results for \"'+query+'\"':category?.name||'Shop All Products';
  const description=search?'Products matching \"'+query+'\" from the current catalogue.':category?.description||'Browse the complete Anything at Supun product catalogue.';
  const hasFilters=brands.length>0||sale||stock||priceLimit!==null;
  const resetFilters=()=>{setBrands([]);setSale(false);setStock(false);setPriceMax(null);setPage(1)};
  const toggleBrand=(brand:string)=>{setBrands(current=>current.includes(brand)?current.filter(item=>item!==brand):[...current,brand]);setPage(1)};

  const sidebar = (
    <aside
      id="catalog-filters"
      className={`catalog-filters ${filtersOpen ? "show" : ""}`}
      aria-label="Product filters"
    >
      <div className="catalog-filter-head">
        <span>
          <SlidersHorizontal />
          Filters
        </span>
        <button
          type="button"
          onClick={() => setFiltersOpen(false)}
          aria-label="Close filters"
        >
          <X />
        </button>
      </div>
      <div className="catalog-filter-block">
        <div className="catalog-filter-label">
          <h3>Price range</h3>
          <b>Up to Rs. {priceMax.toLocaleString("en-LK")}</b>
        </div>
        <input
          className="catalog-price-range"
          type="range"
          min="0"
          max={scopeMax || 1}
          step="100"
          value={priceMax}
          onChange={(event) => {
            setPriceMax(Number(event.target.value));
            setPage(1);
          }}
          aria-label="Maximum product price"
        />
        <div className="catalog-range-values">
          <span>Rs. 0</span>
          <span>Rs. {scopeMax.toLocaleString("en-LK")}</span>
        </div>
      </div>
      <div className="catalog-filter-block">
        <h3>Brand</h3>
        <div className="catalog-filter-options">
          {availableBrands.map((brand) => (
            <label key={brand}>
              <input
                type="checkbox"
                checked={brands.includes(brand)}
                onChange={() => toggleBrand(brand)}
              />
              <span>{brand}</span>
              <small>{brandCounts.get(brand)}</small>
            </label>
          ))}
        </div>
      </div>
      <div className="catalog-filter-block">
        <h3>Availability</h3>
        <div className="catalog-filter-options">
          <label>
            <input
              type="checkbox"
              checked={sale}
              onChange={(event) => {
                setSale(event.target.checked);
                setPage(1);
              }}
            />
            <span>On sale</span>
          </label>
          <label>
            <input
              type="checkbox"
              checked={stock}
              onChange={(event) => {
                setStock(event.target.checked);
                setPage(1);
              }}
            />
            <span>In stock</span>
          </label>
        </div>
      </div>
      <button
        className="catalog-clear"
        type="button"
        onClick={resetFilters}
        disabled={!hasFilters}
      >
        <RotateCcw />
        Clear filters
      </button>
    </aside>
  );

  if (search && !query) {
    return (
      <main className="catalog-page catalog-empty-search">
        <section className="catalog-hero">
          <div className="container">
            <div>
              <span>PRODUCT SEARCH</span>
              <h1>Find something you’ll love</h1>
              <p>Use the search field above, or browse the complete collection.</p>
            </div>
          </div>
        </section>
        <div className="container catalog-search-state">
          <h2>What are you looking for?</h2>
          <p>Search by product, brand, or category to see matching items.</p>
          <Link to="/shop">Browse all products</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="catalog-page">
      <section className="catalog-hero">
        <div className="container">
          <div>
            <span>{search ? "PRODUCT SEARCH" : "SHOP COLLECTION"}</span>
            <h1>{title}</h1>
            <p>{description}</p>
          </div>
          {category && <OptimizedImage src={category.image} sizes="(max-width: 760px) 100px, 205px" alt="" aria-hidden="true" decoding="async" fetchPriority="high" />}
        </div>
      </section>
      <div className="container catalog-shell">
        {facets.error&&<div role="alert"><p>Unable to load filters. {facets.error.message}</p><button onClick={()=>void facets.refetch()}>Try again</button></div>}
        {categoriesError&&<div role="alert"><p>Unable to load categories. {categoriesError}</p><button type="button" onClick={reloadCategories}>Try again</button></div>}
        <nav className="catalog-breadcrumb" aria-label="Breadcrumb">
          <Link to="/">
            <Home />
            Home
          </Link>
          <ChevronRight />
          <span>{title}</span>
        </nav>
        {!search && !slug ? (
          <CategoryNavigation
            mode="links"
            label="Featured product collections"
            items={shopCollections.map((item, index) => {
              const active = item.id === collectionSlug;
              return {
                id: item.id,
                name: item.name,
                image: item.image,
                productCount: collectionCounts[index].data?.total??0,
                to: active ? "/shop" : `/shop?collection=${item.id}`,
                active,
              };
            })}
          />
        ) : null}
        {!search && category ? (
          <CategoryNavigation
            mode="children"
            categories={category.children}
            parent={category}
            selectedSlug={subcategorySlug}
          />
        ) : null}
        <div className="catalog-toolbar">
          <p>
            Showing{" "}
            <b>
              {first}–{last}
            </b>{" "}
            of <b>{total}</b> results
          </p>
          <button
            className="catalog-filter-trigger"
            type="button"
            onClick={() => setFiltersOpen(true)}
            aria-controls="catalog-filters"
            aria-expanded={filtersOpen}
          >
            <Filter />
            Filters{hasFilters && <i />}
          </button>
          {hasFilters && (
            <button
              className="catalog-toolbar-clear"
              type="button"
              onClick={resetFilters}
            >
              <RotateCcw />
              Clear filters
            </button>
          )}
          <div className="catalog-view-toggle" aria-label="Product view">
            <button
              type="button"
              className={view === "grid" ? "active" : ""}
              onClick={() => setView("grid")}
              aria-label="Grid view"
              aria-pressed={view === "grid"}
            >
              <Grid3X3 />
            </button>
            <button
              type="button"
              className={view === "list" ? "active" : ""}
              onClick={() => setView("list")}
              aria-label="List view"
              aria-pressed={view === "list"}
            >
              <List />
            </button>
          </div>
          <label className="catalog-sort">
            <span>Sort by</span>
            <select
              value={sort}
              onChange={(event) => {
                setSort(event.target.value as SortOption);
                setPage(1);
              }}
            >
              <option value="default">Default sorting</option>
              <option value="low">Price: low to high</option>
              <option value="high">Price: high to low</option>
              <option value="rating">Most popular</option>
              <option value="newest">Newest</option>
            </select>
          </label>
        </div>
        <div className="catalog-layout">
          {sidebar}
          <section className="catalog-results" aria-live="polite">
            {productsLoading ? <ProductSkeletons count={9}/> : productsError ? <div role="alert"><p>{productsError}</p><button type="button" onClick={reloadProducts}>Try again</button></div> : visible.length ? (
              <div
                className={`product-grid catalog-product-grid ${view === "list" ? "list-view" : ""}`}
              >
                {visible.map((product, index) => (
                  <ProductCard key={product.id} product={product} priority={index<3} />
                ))}
              </div>
            ) : (
              <div className="catalog-empty">
                <Filter />
                <h2>No matching products</h2>
                <p>Try changing or clearing your current filters.</p>
                <button type="button" onClick={resetFilters}>
                  Clear filters
                </button>
              </div>
            )}
            {pageCount > 1 && (
              <nav className="catalog-pagination" aria-label="Product pages">
                <button
                  type="button"
                  onClick={() => setPage((value) => Math.max(1, value - 1))}
                  disabled={currentPage === 1}
                  aria-label="Previous page"
                >
                  <ChevronLeft />
                </button>
                {Array.from({ length: pageCount }, (_, index) => index + 1).map(
                  (number) => (
                    <button
                      type="button"
                      key={number}
                      className={number === currentPage ? "active" : ""}
                      onClick={() => setPage(number)}
                      aria-current={number === currentPage ? "page" : undefined}
                    >
                      {number}
                    </button>
                  ),
                )}
                <button
                  type="button"
                  onClick={() =>
                    setPage((value) => Math.min(pageCount, value + 1))
                  }
                  disabled={currentPage === pageCount}
                  aria-label="Next page"
                >
                  <ChevronRight />
                </button>
              </nav>
            )}
          </section>
        </div>
      </div>
      {filtersOpen && (
        <button
          className="catalog-filter-overlay"
          type="button"
          onClick={() => setFiltersOpen(false)}
          aria-label="Close filter drawer"
        />
      )}
    </main>
  );
}
