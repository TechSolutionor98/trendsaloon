import React from 'react';
import {
  Star, Lightbulb, UsersThree, ListDashes, Medal, UserFocus,
  MapPin, EnvelopeSimple, Phone
} from 'phosphor-react';
import { Users, Phone as LucidePhone, Mail, Clock, MapPin as LucideMapPin } from 'lucide-react';
import { useLanguage } from "../context/LanguageContext";
import TranslatedText from "../components/TranslatedText";

function AboutUs() {
  const { getLocalizedPath } = useLanguage();
  
  return (
    <div className="bg-white min-h-screen">
      {/* Header */}
      <div className="bg-gray-50 border-b border-gray-200">
        <div className="max-w-4xl mx-auto px-6 py-12 text-center">
          <div className="flex justify-center mb-6">
            <div className="bg-lime-500 rounded-full p-4">
              <Users className="w-12 h-12 text-white" />
            </div>
          </div>
          <h1 className="text-4xl font-bold text-gray-900 mb-4">
            <TranslatedText>About Us</TranslatedText>
          </h1>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            <TranslatedText>Discover Trend Saloon - Luxury barber, wellness, and grooming products in Ajman, UAE</TranslatedText>
          </p>
        </div>
      </div>

      <div className="font-poppins text-black">
      {/* About Section */}
      <div className="bg-white px-4 py-10 md:px-20 grid md:grid-cols-2 items-center gap-10">
        <div className="text-center md:text-left">
          <h2 className="text-2xl md:text-3xl font-bold mb-4"><TranslatedText>ABOUT US</TranslatedText></h2>
          <p className="text-[17px] leading-[23px] font-[400]">
            <strong>Trend Saloon</strong>, powered by Trend Cosmetica, is a premier destination for luxury grooming, wellness treatments, and authentic beauty &amp; personal care products in Al Yasmeen, Ajman, United Arab Emirates. Since our inception, we have been driven by a commitment to quality, craftsmanship, and customer satisfaction.
            With a focus on excellence and care, Trend Saloon offers premium salon services, Moroccan baths, skincare, haircare, and grooming essentials across the UAE.

          </p>
        </div>
        <div>
          <img src="/about-us.png" alt="Catalogue" className="rounded-xl w-full shadow" />
        </div>
      </div>

      {/* Vision Section */}
      <div className="text-center px-4 py-10 md:px-32">
        <h2 className="text-2xl font-bold mb-4"><TranslatedText>Our Vision</TranslatedText></h2>
        <p className="text-[17px] leading-[23px] font-[400] mb-6">
          To be recognized as a leading salon and personal care destination in the UAE, consistently setting new standards of hospitality, quality, and self-care.
        </p>
        <img src="/our-vision.jpg" alt="Vision" className="rounded-xl mx-auto w-full max-w-3xl shadow" />
      </div>

      {/* Mission Section */}
      <div className="text-center px-4 py-10 md:px-32">
        <h2 className="text-2xl font-bold mb-4"><TranslatedText>Our Mission</TranslatedText></h2>
        <p className="text-[17px] leading-[23px] font-[400]">
          <strong>Trend Saloon</strong> aims to deliver exceptional grooming, relaxation, and authentic beauty products through skilled professionals, premium formulations, and attentive service.
        </p>
      </div>

      {/* Core Values Section */}
      <div className="bg-white px-4 py-10 md:px-32 text-center">
        <h2 className="text-3xl font-bold mb-8"><TranslatedText>Core Values</TranslatedText></h2>
        <div className="max-w-5xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-gray-50 rounded-lg p-6 text-center">
              <div className="flex justify-center mb-4">
                <div className="text-lime-500">
                  <Star size={40} />
                </div>
              </div>
              <h4 className="text-lg font-bold text-black mb-2"><TranslatedText>Integrity</TranslatedText></h4>
              <p className="text-[16px] leading-[22px] text-gray-700"><TranslatedText>Conducting business with honesty and transparency</TranslatedText></p>
            </div>
            
            <div className="bg-gray-50 rounded-lg p-6 text-center">
              <div className="flex justify-center mb-4">
                <div className="text-lime-500">
                  <Lightbulb size={40} />
                </div>
              </div>
              <h4 className="text-lg font-bold text-black mb-2"><TranslatedText>Innovation</TranslatedText></h4>
              <p className="text-[16px] leading-[22px] text-gray-700"><TranslatedText>Embracing new technologies and ideas to stay ahead</TranslatedText></p>
            </div>
            
            <div className="bg-gray-50 rounded-lg p-6 text-center">
              <div className="flex justify-center mb-4">
                <div className="text-lime-500">
                  <UserFocus size={40} />
                </div>
              </div>
              <h4 className="text-lg font-bold text-black mb-2"><TranslatedText>Customer Focus</TranslatedText></h4>
              <p className="text-[16px] leading-[22px] text-gray-700"><TranslatedText>Prioritizing customer needs in every decision</TranslatedText></p>
            </div>
            
            <div className="bg-gray-50 rounded-lg p-6 text-center">
              <div className="flex justify-center mb-4">
                <div className="text-lime-500">
                  <Medal size={40} />
                </div>
              </div>
              <h4 className="text-lg font-bold text-black mb-2"><TranslatedText>Excellence</TranslatedText></h4>
              <p className="text-[16px] leading-[22px] text-gray-700"><TranslatedText>Striving for superior quality in products and services</TranslatedText></p>
            </div>
            
            <div className="bg-gray-50 rounded-lg p-6 text-center md:col-span-2 md:max-w-lg md:mx-auto">
              <div className="flex justify-center mb-4">
                <div className="text-lime-500">
                  <UsersThree size={40} />
                </div>
              </div>
              <h4 className="text-lg font-bold text-black mb-2"><TranslatedText>Teamwork</TranslatedText></h4>
              <p className="text-[16px] leading-[22px] text-gray-700"><TranslatedText>Fostering collaboration to achieve shared goals</TranslatedText></p>
            </div>
          </div>
        </div>

        {/* Product Range Section */}
        <div className="max-w-5xl mx-auto mt-12">
          <h3 className="text-2xl font-bold mb-8 text-center"><TranslatedText>Our Product Range</TranslatedText></h3>
          <div className="bg-lime-50 rounded-lg p-8 border border-lime-200 text-center">
            <div className="flex justify-center mb-6">
              <div className="text-lime-500">
                <ListDashes size={40} />
              </div>
            </div>
            <h4 className="text-lg font-bold text-black mb-4">Diverse Portfolio</h4>
            <p className="text-[16px] leading-[22px] text-gray-700 mb-6 max-w-2xl mx-auto">
              Trend Saloon offers a curated portfolio of services and products including:
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mx-auto">
              <div className="bg-white rounded-lg p-4 shadow-sm">
                <div className="text-lime-500 font-bold text-lg mb-2">💻</div>
                <p className="text-[16px] leading-[22px] text-gray-700 font-medium">
                  Laptops and notebooks for students, professionals, and enterprises
                </p>
              </div>
              <div className="bg-white rounded-lg p-4 shadow-sm">
                <div className="text-lime-500 font-bold text-lg mb-2">🖱️</div>
                <p className="text-[16px] leading-[22px] text-gray-700 font-medium">
                  Computer peripherals and accessories
                </p>
              </div>
              <div className="bg-white rounded-lg p-4 shadow-sm">
                <div className="text-lime-500 font-bold text-lg mb-2">🏢</div>
                <p className="text-[16px] leading-[22px] text-gray-700 font-medium">
                  IT solutions tailored for businesses and educational institutions
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>


      {/* Contact Information */}
      <section className="bg-gray-50 text-black p-4">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-8">
            <h2 className="text-2xl font-semibold mb-2"><TranslatedText>Contact Information</TranslatedText></h2>
            <p className="text-black"><TranslatedText>Get in touch with our team for any questions or concerns</TranslatedText></p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
            <div className="text-center">
              <div className="flex justify-center mb-2">
                <LucidePhone className="w-5 h-5 text-lime-500" />
              </div>
              <h3 className="font-medium mb-1"><TranslatedText>Phone</TranslatedText></h3>
              <a href="tel:+971559740849" className="text-lime-500">
                +971 559 740 849
              </a>
            </div>
            
            <div className="text-center">
              <div className="flex justify-center mb-2">
                <Mail className="w-5 h-5 text-lime-500" />
              </div>
              <h3 className="font-medium mb-1"><TranslatedText>Email</TranslatedText></h3>
              <a href="mailto:support@trendcosmetica.com" className="text-lime-500">
                support@trendcosmetica.com
              </a>
            </div>
            
            <div className="text-center">
              <div className="flex justify-center mb-2">
                <Clock className="w-5 h-5 text-lime-500" />
              </div>
              <h3 className="font-medium mb-1"><TranslatedText>Hours</TranslatedText></h3>
              <p className="text-lime-500"><TranslatedText>Daily 9:00 AM - 7:00 PM</TranslatedText></p>
            </div>
            
            <div className="text-center">
              <div className="flex justify-center mb-2">
                <LucideMapPin className="w-5 h-5 text-lime-500" />
              </div>
              <h3 className="font-medium mb-1"><TranslatedText>Address</TranslatedText></h3>
              <p className="text-lime-500"><TranslatedText>Al Yasmeen, Ajman, UAE</TranslatedText></p>
            </div>
          </div>
          
          <div className="text-center pt-4 border-t border-gray-700">
            <p className="text-black">
              <strong>trendcosmetica.com</strong><br />
              <b><TranslatedText>Trend Saloon powered by Trend Cosmetica</TranslatedText></b>
            </p>
          </div>
        </div>
      </section>
      </div>
    </div>
  );
}

export default AboutUs;
