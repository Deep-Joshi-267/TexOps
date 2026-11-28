--
-- PostgreSQL database dump
--

\restrict LhbIOxfww5sQevY6fx9e1CJ3HSI15gl1lJ1UxdOct7rfzXxepjXALdQr5PKAKh8

-- Dumped from database version 18.3
-- Dumped by pg_dump version 18.3

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: pg_trgm; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA public;


--
-- Name: EXTENSION pg_trgm; Type: COMMENT; Schema: -; Owner: 
--

COMMENT ON EXTENSION pg_trgm IS 'text similarity measurement and index searching based on trigrams';


--
-- Name: amount_type; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.amount_type AS ENUM (
    'percent',
    'flat'
);


ALTER TYPE public.amount_type OWNER TO postgres;

--
-- Name: batch_status; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.batch_status AS ENUM (
    'in_process',
    'approved',
    'discarded'
);


ALTER TYPE public.batch_status OWNER TO postgres;

--
-- Name: inventory_source; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.inventory_source AS ENUM (
    'purchase',
    'manual'
);


ALTER TYPE public.inventory_source OWNER TO postgres;

--
-- Name: invoice_payment_status; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.invoice_payment_status AS ENUM (
    'pending',
    'paid'
);


ALTER TYPE public.invoice_payment_status OWNER TO postgres;

--
-- Name: item_category; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.item_category AS ENUM (
    'raw_material',
    'finished_good'
);


ALTER TYPE public.item_category OWNER TO postgres;

--
-- Name: item_unit; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.item_unit AS ENUM (
    'kg',
    'g',
    'pcs',
    'meter',
    'box'
);


ALTER TYPE public.item_unit OWNER TO postgres;

--
-- Name: processed_source; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.processed_source AS ENUM (
    'processing',
    'manual'
);


ALTER TYPE public.processed_source OWNER TO postgres;

--
-- Name: purchase_status; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.purchase_status AS ENUM (
    'ordered',
    'received'
);


ALTER TYPE public.purchase_status OWNER TO postgres;

--
-- Name: quotation_status; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.quotation_status AS ENUM (
    'pending',
    'approved'
);


ALTER TYPE public.quotation_status OWNER TO postgres;

--
-- Name: set_updated_at(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.set_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;


ALTER FUNCTION public.set_updated_at() OWNER TO postgres;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: company_settings; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.company_settings (
    id integer DEFAULT 1 NOT NULL,
    name character varying(150) NOT NULL,
    address text NOT NULL,
    phone character varying(20) NOT NULL,
    email character varying(150) NOT NULL,
    logo_url text,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT single_row CHECK ((id = 1))
);


ALTER TABLE public.company_settings OWNER TO postgres;

--
-- Name: customers; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.customers (
    id integer NOT NULL,
    name character varying(150) NOT NULL,
    phone character varying(20) NOT NULL,
    email character varying(150),
    gst_number character varying(20),
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.customers OWNER TO postgres;

--
-- Name: customers_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.customers_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.customers_id_seq OWNER TO postgres;

--
-- Name: customers_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.customers_id_seq OWNED BY public.customers.id;


--
-- Name: invoice_items; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.invoice_items (
    id integer NOT NULL,
    invoice_id integer NOT NULL,
    item_id integer NOT NULL,
    quantity numeric(10,2) NOT NULL,
    rate numeric(10,2) NOT NULL,
    discount_type public.amount_type,
    discount_value numeric(10,2) DEFAULT 0 NOT NULL,
    amount numeric(12,2) NOT NULL,
    hsn_code character varying(20),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT invoice_items_discount_value_check CHECK ((discount_value >= (0)::numeric)),
    CONSTRAINT invoice_items_quantity_check CHECK ((quantity > (0)::numeric)),
    CONSTRAINT invoice_items_rate_check CHECK ((rate >= (0)::numeric))
);


ALTER TABLE public.invoice_items OWNER TO postgres;

--
-- Name: invoice_items_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.invoice_items_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.invoice_items_id_seq OWNER TO postgres;

--
-- Name: invoice_items_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.invoice_items_id_seq OWNED BY public.invoice_items.id;


--
-- Name: invoices; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.invoices (
    id integer NOT NULL,
    invoice_number character varying(50) NOT NULL,
    customer_id integer NOT NULL,
    client_address text NOT NULL,
    client_phone character varying(20) NOT NULL,
    client_email character varying(150) NOT NULL,
    client_gst character varying(20),
    invoice_date date DEFAULT CURRENT_DATE NOT NULL,
    due_date date,
    subtotal numeric(12,2) DEFAULT 0 NOT NULL,
    discount_type public.amount_type,
    discount_value numeric(10,2) DEFAULT 0 NOT NULL,
    tax_type public.amount_type,
    tax_value numeric(10,2) DEFAULT 0 NOT NULL,
    shipping_type public.amount_type,
    shipping_value numeric(10,2) DEFAULT 0 NOT NULL,
    total numeric(12,2) DEFAULT 0 NOT NULL,
    notes text,
    terms text,
    payment_status public.invoice_payment_status DEFAULT 'pending'::public.invoice_payment_status NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT invoices_discount_value_check CHECK ((discount_value >= (0)::numeric)),
    CONSTRAINT invoices_shipping_value_check CHECK ((shipping_value >= (0)::numeric)),
    CONSTRAINT invoices_tax_value_check CHECK ((tax_value >= (0)::numeric))
);


ALTER TABLE public.invoices OWNER TO postgres;

--
-- Name: invoices_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.invoices_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.invoices_id_seq OWNER TO postgres;

--
-- Name: invoices_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.invoices_id_seq OWNED BY public.invoices.id;


--
-- Name: items; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.items (
    id integer NOT NULL,
    item_code character varying(20) GENERATED ALWAYS AS (('ITM-'::text || lpad((id)::text, 3, '0'::text))) STORED,
    name character varying(150) NOT NULL,
    category public.item_category NOT NULL,
    unit public.item_unit NOT NULL,
    reorder_level numeric(10,2) DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT items_reorder_level_check CHECK ((reorder_level >= (0)::numeric))
);


ALTER TABLE public.items OWNER TO postgres;

--
-- Name: items_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.items_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.items_id_seq OWNER TO postgres;

--
-- Name: items_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.items_id_seq OWNED BY public.items.id;


--
-- Name: processed_inventory; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.processed_inventory (
    id integer NOT NULL,
    pi_code character varying(20) GENERATED ALWAYS AS (('PI-'::text || lpad((id)::text, 3, '0'::text))) STORED,
    item_id integer NOT NULL,
    batch_id integer,
    quantity numeric(10,2) NOT NULL,
    source public.processed_source NOT NULL,
    received_date date DEFAULT CURRENT_DATE NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_batch_source_consistency CHECK ((((source = 'processing'::public.processed_source) AND (batch_id IS NOT NULL)) OR ((source = 'manual'::public.processed_source) AND (batch_id IS NULL)))),
    CONSTRAINT processed_inventory_quantity_check CHECK ((quantity > (0)::numeric))
);


ALTER TABLE public.processed_inventory OWNER TO postgres;

--
-- Name: processed_inventory_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.processed_inventory_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.processed_inventory_id_seq OWNER TO postgres;

--
-- Name: processed_inventory_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.processed_inventory_id_seq OWNED BY public.processed_inventory.id;


--
-- Name: processing_batch_inputs; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.processing_batch_inputs (
    id integer NOT NULL,
    batch_id integer NOT NULL,
    raw_inventory_id integer NOT NULL,
    quantity_used numeric(10,2) NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT processing_batch_inputs_quantity_used_check CHECK ((quantity_used > (0)::numeric))
);


ALTER TABLE public.processing_batch_inputs OWNER TO postgres;

--
-- Name: processing_batch_inputs_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.processing_batch_inputs_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.processing_batch_inputs_id_seq OWNER TO postgres;

--
-- Name: processing_batch_inputs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.processing_batch_inputs_id_seq OWNED BY public.processing_batch_inputs.id;


--
-- Name: processing_batches; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.processing_batches (
    id integer NOT NULL,
    batch_no character varying(20) GENERATED ALWAYS AS (('BATCH-'::text || lpad((id)::text, 3, '0'::text))) STORED,
    output_item_id integer NOT NULL,
    output_quantity numeric(10,2),
    status public.batch_status DEFAULT 'in_process'::public.batch_status NOT NULL,
    batch_date date DEFAULT CURRENT_DATE NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_output_quantity_consistency CHECK ((((status = 'approved'::public.batch_status) AND (output_quantity IS NOT NULL) AND (output_quantity > (0)::numeric)) OR ((status = ANY (ARRAY['in_process'::public.batch_status, 'discarded'::public.batch_status])) AND (output_quantity IS NULL))))
);


ALTER TABLE public.processing_batches OWNER TO postgres;

--
-- Name: processing_batches_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.processing_batches_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.processing_batches_id_seq OWNER TO postgres;

--
-- Name: processing_batches_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.processing_batches_id_seq OWNED BY public.processing_batches.id;


--
-- Name: purchases; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.purchases (
    id integer NOT NULL,
    item_id integer NOT NULL,
    supplier_id integer NOT NULL,
    quantity numeric(10,2) NOT NULL,
    unit_cost numeric(10,2) NOT NULL,
    total_price numeric(12,2) GENERATED ALWAYS AS ((quantity * unit_cost)) STORED,
    order_date date DEFAULT CURRENT_DATE NOT NULL,
    status public.purchase_status DEFAULT 'ordered'::public.purchase_status NOT NULL,
    received_date date,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_received_date_consistency CHECK ((((status = 'ordered'::public.purchase_status) AND (received_date IS NULL)) OR ((status = 'received'::public.purchase_status) AND (received_date IS NOT NULL)))),
    CONSTRAINT purchases_quantity_check CHECK ((quantity > (0)::numeric)),
    CONSTRAINT purchases_unit_cost_check CHECK ((unit_cost >= (0)::numeric))
);


ALTER TABLE public.purchases OWNER TO postgres;

--
-- Name: purchases_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.purchases_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.purchases_id_seq OWNER TO postgres;

--
-- Name: purchases_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.purchases_id_seq OWNED BY public.purchases.id;


--
-- Name: quotation_items; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.quotation_items (
    id integer NOT NULL,
    quotation_id integer NOT NULL,
    item_id integer NOT NULL,
    quantity numeric(10,2) NOT NULL,
    rate numeric(10,2) NOT NULL,
    discount_type public.amount_type,
    discount_value numeric(10,2) DEFAULT 0 NOT NULL,
    amount numeric(12,2) NOT NULL,
    hsn_code character varying(20),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT quotation_items_discount_value_check CHECK ((discount_value >= (0)::numeric)),
    CONSTRAINT quotation_items_quantity_check CHECK ((quantity > (0)::numeric)),
    CONSTRAINT quotation_items_rate_check CHECK ((rate >= (0)::numeric))
);


ALTER TABLE public.quotation_items OWNER TO postgres;

--
-- Name: quotation_items_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.quotation_items_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.quotation_items_id_seq OWNER TO postgres;

--
-- Name: quotation_items_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.quotation_items_id_seq OWNED BY public.quotation_items.id;


--
-- Name: quotations; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.quotations (
    id integer NOT NULL,
    quotation_number character varying(50) NOT NULL,
    customer_id integer NOT NULL,
    client_address text NOT NULL,
    client_phone character varying(20) NOT NULL,
    client_email character varying(150) NOT NULL,
    client_gst character varying(20),
    quotation_date date DEFAULT CURRENT_DATE NOT NULL,
    valid_till date,
    subtotal numeric(12,2) DEFAULT 0 NOT NULL,
    discount_type public.amount_type,
    discount_value numeric(10,2) DEFAULT 0 NOT NULL,
    tax_type public.amount_type,
    tax_value numeric(10,2) DEFAULT 0 NOT NULL,
    shipping_type public.amount_type,
    shipping_value numeric(10,2) DEFAULT 0 NOT NULL,
    total numeric(12,2) DEFAULT 0 NOT NULL,
    notes text,
    terms text,
    status public.quotation_status DEFAULT 'pending'::public.quotation_status NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT quotations_discount_value_check CHECK ((discount_value >= (0)::numeric)),
    CONSTRAINT quotations_shipping_value_check CHECK ((shipping_value >= (0)::numeric)),
    CONSTRAINT quotations_tax_value_check CHECK ((tax_value >= (0)::numeric))
);


ALTER TABLE public.quotations OWNER TO postgres;

--
-- Name: quotations_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.quotations_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.quotations_id_seq OWNER TO postgres;

--
-- Name: quotations_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.quotations_id_seq OWNED BY public.quotations.id;


--
-- Name: raw_inventory; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.raw_inventory (
    id integer NOT NULL,
    item_id integer NOT NULL,
    purchase_id integer,
    supplier_id integer,
    quantity numeric(10,2) NOT NULL,
    source public.inventory_source NOT NULL,
    received_date date DEFAULT CURRENT_DATE NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_purchase_source_consistency CHECK ((((source = 'purchase'::public.inventory_source) AND (purchase_id IS NOT NULL) AND (supplier_id IS NULL)) OR ((source = 'manual'::public.inventory_source) AND (purchase_id IS NULL)))),
    CONSTRAINT raw_inventory_quantity_check CHECK ((quantity > (0)::numeric))
);


ALTER TABLE public.raw_inventory OWNER TO postgres;

--
-- Name: raw_inventory_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.raw_inventory_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.raw_inventory_id_seq OWNER TO postgres;

--
-- Name: raw_inventory_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.raw_inventory_id_seq OWNED BY public.raw_inventory.id;


--
-- Name: suppliers; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.suppliers (
    id integer NOT NULL,
    name character varying(150) NOT NULL,
    phone character varying(20),
    email character varying(150),
    gst_number character varying(20),
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.suppliers OWNER TO postgres;

--
-- Name: suppliers_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.suppliers_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.suppliers_id_seq OWNER TO postgres;

--
-- Name: suppliers_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.suppliers_id_seq OWNED BY public.suppliers.id;


--
-- Name: customers id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.customers ALTER COLUMN id SET DEFAULT nextval('public.customers_id_seq'::regclass);


--
-- Name: invoice_items id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.invoice_items ALTER COLUMN id SET DEFAULT nextval('public.invoice_items_id_seq'::regclass);


--
-- Name: invoices id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.invoices ALTER COLUMN id SET DEFAULT nextval('public.invoices_id_seq'::regclass);


--
-- Name: items id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.items ALTER COLUMN id SET DEFAULT nextval('public.items_id_seq'::regclass);


--
-- Name: processed_inventory id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.processed_inventory ALTER COLUMN id SET DEFAULT nextval('public.processed_inventory_id_seq'::regclass);


--
-- Name: processing_batch_inputs id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.processing_batch_inputs ALTER COLUMN id SET DEFAULT nextval('public.processing_batch_inputs_id_seq'::regclass);


--
-- Name: processing_batches id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.processing_batches ALTER COLUMN id SET DEFAULT nextval('public.processing_batches_id_seq'::regclass);


--
-- Name: purchases id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.purchases ALTER COLUMN id SET DEFAULT nextval('public.purchases_id_seq'::regclass);


--
-- Name: quotation_items id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.quotation_items ALTER COLUMN id SET DEFAULT nextval('public.quotation_items_id_seq'::regclass);


--
-- Name: quotations id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.quotations ALTER COLUMN id SET DEFAULT nextval('public.quotations_id_seq'::regclass);


--
-- Name: raw_inventory id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.raw_inventory ALTER COLUMN id SET DEFAULT nextval('public.raw_inventory_id_seq'::regclass);


--
-- Name: suppliers id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.suppliers ALTER COLUMN id SET DEFAULT nextval('public.suppliers_id_seq'::regclass);


--
-- Name: company_settings company_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.company_settings
    ADD CONSTRAINT company_settings_pkey PRIMARY KEY (id);


--
-- Name: customers customers_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.customers
    ADD CONSTRAINT customers_pkey PRIMARY KEY (id);


--
-- Name: invoice_items invoice_items_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.invoice_items
    ADD CONSTRAINT invoice_items_pkey PRIMARY KEY (id);


--
-- Name: invoices invoices_invoice_number_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_invoice_number_key UNIQUE (invoice_number);


--
-- Name: invoices invoices_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_pkey PRIMARY KEY (id);


--
-- Name: items items_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.items
    ADD CONSTRAINT items_pkey PRIMARY KEY (id);


--
-- Name: processed_inventory processed_inventory_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.processed_inventory
    ADD CONSTRAINT processed_inventory_pkey PRIMARY KEY (id);


--
-- Name: processing_batch_inputs processing_batch_inputs_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.processing_batch_inputs
    ADD CONSTRAINT processing_batch_inputs_pkey PRIMARY KEY (id);


--
-- Name: processing_batches processing_batches_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.processing_batches
    ADD CONSTRAINT processing_batches_pkey PRIMARY KEY (id);


--
-- Name: purchases purchases_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.purchases
    ADD CONSTRAINT purchases_pkey PRIMARY KEY (id);


--
-- Name: quotation_items quotation_items_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.quotation_items
    ADD CONSTRAINT quotation_items_pkey PRIMARY KEY (id);


--
-- Name: quotations quotations_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.quotations
    ADD CONSTRAINT quotations_pkey PRIMARY KEY (id);


--
-- Name: quotations quotations_quotation_number_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.quotations
    ADD CONSTRAINT quotations_quotation_number_key UNIQUE (quotation_number);


--
-- Name: raw_inventory raw_inventory_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.raw_inventory
    ADD CONSTRAINT raw_inventory_pkey PRIMARY KEY (id);


--
-- Name: suppliers suppliers_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.suppliers
    ADD CONSTRAINT suppliers_pkey PRIMARY KEY (id);


--
-- Name: items unique_active_item_name; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.items
    ADD CONSTRAINT unique_active_item_name UNIQUE NULLS NOT DISTINCT (name);


--
-- Name: idx_customers_email_search; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_customers_email_search ON public.customers USING gin (email public.gin_trgm_ops);


--
-- Name: idx_customers_gst; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_customers_gst ON public.customers USING btree (gst_number);


--
-- Name: idx_customers_is_active; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_customers_is_active ON public.customers USING btree (is_active);


--
-- Name: idx_customers_name_search; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_customers_name_search ON public.customers USING gin (name public.gin_trgm_ops);


--
-- Name: idx_customers_phone; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_customers_phone ON public.customers USING btree (phone);


--
-- Name: idx_invoice_items_invoice_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_invoice_items_invoice_id ON public.invoice_items USING btree (invoice_id);


--
-- Name: idx_invoice_items_item_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_invoice_items_item_id ON public.invoice_items USING btree (item_id);


--
-- Name: idx_invoices_customer_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_invoices_customer_id ON public.invoices USING btree (customer_id);


--
-- Name: idx_invoices_invoice_date; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_invoices_invoice_date ON public.invoices USING btree (invoice_date);


--
-- Name: idx_invoices_invoice_number; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_invoices_invoice_number ON public.invoices USING btree (invoice_number);


--
-- Name: idx_invoices_payment_status; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_invoices_payment_status ON public.invoices USING btree (payment_status);


--
-- Name: idx_items_category; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_items_category ON public.items USING btree (category);


--
-- Name: idx_items_is_active; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_items_is_active ON public.items USING btree (is_active);


--
-- Name: idx_items_name_search; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_items_name_search ON public.items USING gin (name public.gin_trgm_ops);


--
-- Name: idx_processed_inventory_batch_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_processed_inventory_batch_id ON public.processed_inventory USING btree (batch_id);


--
-- Name: idx_processed_inventory_item_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_processed_inventory_item_id ON public.processed_inventory USING btree (item_id);


--
-- Name: idx_processed_inventory_received_date; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_processed_inventory_received_date ON public.processed_inventory USING btree (received_date);


--
-- Name: idx_processed_inventory_source; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_processed_inventory_source ON public.processed_inventory USING btree (source);


--
-- Name: idx_processing_batch_inputs_batch_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_processing_batch_inputs_batch_id ON public.processing_batch_inputs USING btree (batch_id);


--
-- Name: idx_processing_batch_inputs_raw_inventory_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_processing_batch_inputs_raw_inventory_id ON public.processing_batch_inputs USING btree (raw_inventory_id);


--
-- Name: idx_processing_batches_batch_date; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_processing_batches_batch_date ON public.processing_batches USING btree (batch_date);


--
-- Name: idx_processing_batches_output_item_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_processing_batches_output_item_id ON public.processing_batches USING btree (output_item_id);


--
-- Name: idx_processing_batches_status; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_processing_batches_status ON public.processing_batches USING btree (status);


--
-- Name: idx_purchases_item_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_purchases_item_id ON public.purchases USING btree (item_id);


--
-- Name: idx_purchases_order_date; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_purchases_order_date ON public.purchases USING btree (order_date);


--
-- Name: idx_purchases_status; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_purchases_status ON public.purchases USING btree (status);


--
-- Name: idx_purchases_supplier_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_purchases_supplier_id ON public.purchases USING btree (supplier_id);


--
-- Name: idx_quotation_items_item_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_quotation_items_item_id ON public.quotation_items USING btree (item_id);


--
-- Name: idx_quotation_items_quotation_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_quotation_items_quotation_id ON public.quotation_items USING btree (quotation_id);


--
-- Name: idx_quotations_customer_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_quotations_customer_id ON public.quotations USING btree (customer_id);


--
-- Name: idx_quotations_quotation_date; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_quotations_quotation_date ON public.quotations USING btree (quotation_date);


--
-- Name: idx_quotations_quotation_number; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_quotations_quotation_number ON public.quotations USING btree (quotation_number);


--
-- Name: idx_quotations_status; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_quotations_status ON public.quotations USING btree (status);


--
-- Name: idx_raw_inventory_item_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_raw_inventory_item_id ON public.raw_inventory USING btree (item_id);


--
-- Name: idx_raw_inventory_purchase_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_raw_inventory_purchase_id ON public.raw_inventory USING btree (purchase_id);


--
-- Name: idx_raw_inventory_received_date; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_raw_inventory_received_date ON public.raw_inventory USING btree (received_date);


--
-- Name: idx_raw_inventory_source; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_raw_inventory_source ON public.raw_inventory USING btree (source);


--
-- Name: idx_raw_inventory_supplier_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_raw_inventory_supplier_id ON public.raw_inventory USING btree (supplier_id);


--
-- Name: idx_suppliers_email_search; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_suppliers_email_search ON public.suppliers USING gin (email public.gin_trgm_ops);


--
-- Name: idx_suppliers_gst; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_suppliers_gst ON public.suppliers USING btree (gst_number);


--
-- Name: idx_suppliers_is_active; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_suppliers_is_active ON public.suppliers USING btree (is_active);


--
-- Name: idx_suppliers_name_search; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_suppliers_name_search ON public.suppliers USING gin (name public.gin_trgm_ops);


--
-- Name: idx_suppliers_phone; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_suppliers_phone ON public.suppliers USING btree (phone);


--
-- Name: customers trg_customers_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER trg_customers_updated_at BEFORE UPDATE ON public.customers FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: invoices trg_invoices_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER trg_invoices_updated_at BEFORE UPDATE ON public.invoices FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: items trg_items_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER trg_items_updated_at BEFORE UPDATE ON public.items FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: processing_batches trg_processing_batches_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER trg_processing_batches_updated_at BEFORE UPDATE ON public.processing_batches FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: purchases trg_purchases_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER trg_purchases_updated_at BEFORE UPDATE ON public.purchases FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: quotations trg_quotations_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER trg_quotations_updated_at BEFORE UPDATE ON public.quotations FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: suppliers trg_suppliers_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER trg_suppliers_updated_at BEFORE UPDATE ON public.suppliers FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: invoice_items invoice_items_invoice_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.invoice_items
    ADD CONSTRAINT invoice_items_invoice_id_fkey FOREIGN KEY (invoice_id) REFERENCES public.invoices(id) ON DELETE CASCADE;


--
-- Name: invoice_items invoice_items_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.invoice_items
    ADD CONSTRAINT invoice_items_item_id_fkey FOREIGN KEY (item_id) REFERENCES public.items(id);


--
-- Name: invoices invoices_customer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id);


--
-- Name: processed_inventory processed_inventory_batch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.processed_inventory
    ADD CONSTRAINT processed_inventory_batch_id_fkey FOREIGN KEY (batch_id) REFERENCES public.processing_batches(id);


--
-- Name: processed_inventory processed_inventory_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.processed_inventory
    ADD CONSTRAINT processed_inventory_item_id_fkey FOREIGN KEY (item_id) REFERENCES public.items(id);


--
-- Name: processing_batch_inputs processing_batch_inputs_batch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.processing_batch_inputs
    ADD CONSTRAINT processing_batch_inputs_batch_id_fkey FOREIGN KEY (batch_id) REFERENCES public.processing_batches(id) ON DELETE CASCADE;


--
-- Name: processing_batch_inputs processing_batch_inputs_raw_inventory_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.processing_batch_inputs
    ADD CONSTRAINT processing_batch_inputs_raw_inventory_id_fkey FOREIGN KEY (raw_inventory_id) REFERENCES public.raw_inventory(id);


--
-- Name: processing_batches processing_batches_output_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.processing_batches
    ADD CONSTRAINT processing_batches_output_item_id_fkey FOREIGN KEY (output_item_id) REFERENCES public.items(id);


--
-- Name: purchases purchases_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.purchases
    ADD CONSTRAINT purchases_item_id_fkey FOREIGN KEY (item_id) REFERENCES public.items(id);


--
-- Name: purchases purchases_supplier_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.purchases
    ADD CONSTRAINT purchases_supplier_id_fkey FOREIGN KEY (supplier_id) REFERENCES public.suppliers(id);


--
-- Name: quotation_items quotation_items_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.quotation_items
    ADD CONSTRAINT quotation_items_item_id_fkey FOREIGN KEY (item_id) REFERENCES public.items(id);


--
-- Name: quotation_items quotation_items_quotation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.quotation_items
    ADD CONSTRAINT quotation_items_quotation_id_fkey FOREIGN KEY (quotation_id) REFERENCES public.quotations(id) ON DELETE CASCADE;


--
-- Name: quotations quotations_customer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.quotations
    ADD CONSTRAINT quotations_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id);


--
-- Name: raw_inventory raw_inventory_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.raw_inventory
    ADD CONSTRAINT raw_inventory_item_id_fkey FOREIGN KEY (item_id) REFERENCES public.items(id);


--
-- Name: raw_inventory raw_inventory_purchase_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.raw_inventory
    ADD CONSTRAINT raw_inventory_purchase_id_fkey FOREIGN KEY (purchase_id) REFERENCES public.purchases(id);


--
-- Name: raw_inventory raw_inventory_supplier_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.raw_inventory
    ADD CONSTRAINT raw_inventory_supplier_id_fkey FOREIGN KEY (supplier_id) REFERENCES public.suppliers(id);


--
-- PostgreSQL database dump complete
--

\unrestrict LhbIOxfww5sQevY6fx9e1CJ3HSI15gl1lJ1UxdOct7rfzXxepjXALdQr5PKAKh8

